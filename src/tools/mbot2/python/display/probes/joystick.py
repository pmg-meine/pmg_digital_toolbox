import cyberpi, event

stift = cyberpi.sketch

@event.start
def start():
    stift.set_speed(10)
    stift.set_size(2)
    stift.set_color(0, 220, 255)
    stift.start()
    stift.move_y(-24)
    print("Start", stift.get_y())

@event.is_press("right")
def rechts():
    stift.move_x(8)
    print("Rechts", stift.get_x())

@event.is_press("a")
def anzeigen():
    cyberpi.screen.render()
    print("Bild")

@event.is_press("b")
def automatisch():
    cyberpi.screen.enable_autorender()
    print("Automatik")
