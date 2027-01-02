import cyberpi, time
s = cyberpi.screen
print("Alias", s is cyberpi.background)
s.fill(0, 0, 64)
for x, y in ((0, 0), (127, 127), (128, 0), (-1, 0)):
    try:
        s.set_pixel(x, y, 255, 0, 0)
        if x == 0:
            print("Pixel vor render")
            time.sleep(2)
            print("Pixel mit render")
        s.render()
        print(x, y, s.get_color(x, y), s.is_color(x, y, 255, 0, 0))
    except Exception as e:
        print(x, y, e)
print("Mitte", s.get_background_pixel(64, 64))
