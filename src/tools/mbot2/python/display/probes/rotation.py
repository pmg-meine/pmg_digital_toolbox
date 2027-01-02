import cyberpi, time
d = cyberpi.display
print("Pixel", d.get_width(), d.get_height())
for winkel in (0, 90, 180, -90, 0):
    d.rotate_to(winkel)
    d.show_label(str(winkel), 16, "top_left", index=0)
    time.sleep(1)
