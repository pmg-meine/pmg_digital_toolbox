import cyberpi
import time

_start = []
_buttons = []
_previous = set()
_busy = False

def start(function):
    _start.append(function)
    return function

def is_press(name):
    def register(function):
        _buttons.append((name, function))
        return function
    return register

def _poll():
    global _previous, _busy
    if not _buttons or _busy:
        return
    down = set(name for name, _ in _buttons if cyberpi.controller.is_press(name))
    pressed = down - _previous
    _previous = down
    _busy = True
    try:
        for name, function in _buttons:
            if name in pressed:
                function()
    finally:
        _busy = False

def _run():
    for function in _start:
        function()
    while _buttons:
        time._tick()
