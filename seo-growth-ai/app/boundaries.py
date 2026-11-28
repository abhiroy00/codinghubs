"""Bounded request buffering before multipart/JSON parsing, including chunked uploads."""
import asyncio

from starlette.responses import JSONResponse


class BodyLimitMiddleware:
    def __init__(self, app, maximum=11_000_000):
        self.app, self.maximum = app, maximum
        self.slots = asyncio.Semaphore(2)

    async def __call__(self, scope, receive, send):
        if scope['type'] != 'http' or scope['method'] in ('GET', 'HEAD', 'OPTIONS'):
            await self.app(scope, receive, send)
            return
        async def reject(status, message):
            await JSONResponse({'error': {'message': message}}, status_code=status)(scope, receive, send)
        try:
            await asyncio.wait_for(self.slots.acquire(), timeout=2)
        except TimeoutError:
            await reject(503, 'Upload capacity is busy; retry shortly')
            return
        try:
            messages, count = [], 0
            deadline = asyncio.get_running_loop().time() + 30
            while True:
                try:
                    message = await asyncio.wait_for(receive(), timeout=max(.01, deadline - asyncio.get_running_loop().time()))
                except TimeoutError:
                    await reject(408, 'Request body timed out')
                    return
                if message['type'] == 'http.disconnect':
                    return
                count += len(message.get('body', b''))
                if count > self.maximum:
                    await reject(413, 'Request exceeds 11 MB')
                    return
                messages.append(message)
                if not message.get('more_body', False):
                    break
            async def bounded_receive():
                return messages.pop(0) if messages else await receive()
            await self.app(scope, bounded_receive, send)
        finally:
            self.slots.release()
