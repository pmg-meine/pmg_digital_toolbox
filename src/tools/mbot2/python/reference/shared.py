import event
import cyberpi
import time

counter = 0


@event.start
def task_one():
    global counter

    while True:
        counter += 1
        print("Task 1:", counter)
        time.sleep(1)


@event.start
def task_two():
    while True:
        print("Task 2:", counter)
        time.sleep(0.5)


@event.is_press("a")
def button_a():
    print("Button A pressed")
    time.sleep(3)
    print("Button A finished")


@event.is_press("b")
def button_b():
    print("Button B pressed")
