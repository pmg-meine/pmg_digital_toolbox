import cyberpi
from _robot import register as _register

def start(function):
    return _register(function, 0)

def is_press(name):
    mask = 1 << cyberpi.controller.keys.index(name.lower())
    def register(function):
        return _register(function, mask)
    return register
