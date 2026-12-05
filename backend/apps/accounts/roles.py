EDUCATORS_GROUP = 'Educators'


def is_educator(user):
    return user.is_authenticated and user.is_active and user.groups.filter(name=EDUCATORS_GROUP).exists()
