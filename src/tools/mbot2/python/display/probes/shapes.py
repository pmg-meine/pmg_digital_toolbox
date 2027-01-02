import cyberpi
s = cyberpi.sprite()

def probe(name, method, *args):
    try:
        method(*args)
        cyberpi.screen.render()
        print(name, "ok")
    except Exception as e:
        print(name, e)

probe("Rand", s.set_color, 255, 255, 0)
probe("Breite", s.set_stroke, 2)
probe("Linie", s.draw_line, 0, 5, 127, 5)
probe("Farbe", s.set_fill, 0, 0, 255)
probe("Rechteck", s.draw_rectangle, 5, 14, 45, 28)
probe("Kreis", s.draw_circle, 90, 28, 16)
probe("Ellipse", s.draw_ellipse, 30, 67, 25, 12)
probe("Dreieck", s.draw_triangle, 70, 90, 90, 50, 110, 90)
probe("Linienzug", s.draw_polyline, [(4, 115), (60, 98), (120, 115)])
