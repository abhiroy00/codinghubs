import { render,screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect,it } from 'vitest'
import { LessonNav } from '../learning/LessonNav'

it('links adjacent days directly to public articles when a day has two topics',()=>{
  render(<MemoryRouter><LessonNav slug="generative-ai" current="/interview/generative-ai/levels/1/articles/activation-functions/" day={3}/></MemoryRouter>)
  expect(screen.getByRole('link',{name:/Previous day/}).getAttribute('href')).toBe('/interview/generative-ai/levels/1/articles/data-splits-leakage/')
  expect(screen.getByRole('link',{name:/Next day/}).getAttribute('href')).toBe('/interview/generative-ai/levels/1/articles/nlp-tokenization/')
})
