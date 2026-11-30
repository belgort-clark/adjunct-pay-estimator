import struct
import zlib

def create_calculator_icon(size, filename):
    """Create a calculator-styled icon"""
    
    # Colors
    navy = (0, 40, 85)          # #002855 Clark navy
    green = (16, 185, 129)       # #10B981 Clark green
    white = (255, 255, 255)
    dark_navy = (0, 25, 55)
    
    # Create pixel grid
    pixels = [[navy for _ in range(size)] for _ in range(size)]
    
    # Use icon128 proportions scaled to current size for ALL sizes
    # icon128: border=18 (14%), padding=16 (12.5%), display_height=12 (9.4%), 
    # button_size=8 (6.25%), button_spacing=4 (3.1%)
    border = max(1, int(size * 0.14))
    padding = max(1, int(size * 0.125))
    display_height = max(1, int(size * 0.094))
    button_size = max(1, int(size * 0.0625))
    button_spacing = max(1, int(size * 0.031))
    
    # Draw border
    for i in range(border):
        for x in range(size):
            pixels[i][x] = green
            pixels[size-1-i][x] = green
        for y in range(size):
            pixels[y][i] = green
            pixels[y][size-1-i] = green
    
    # Display area
    display_top = border + padding
    display_left = border + padding
    display_right = size - display_left
    
    for y in range(display_top, min(display_top + display_height, size)):
        for x in range(display_left, min(display_right, size)):
            if y < size and x < size:
                pixels[y][x] = green
    
    # Calculator buttons (3x3 grid)
    button_area_top = display_top + display_height + padding // 2
    
    for row in range(3):
        for col in range(3):
            btn_y = button_area_top + row * (button_size + button_spacing)
            btn_x = display_left + col * (button_size + button_spacing)
            
            for dy in range(button_size):
                for dx in range(button_size):
                    y = btn_y + dy
                    x = btn_x + dx
                    if y < size and x < size:
                        pixels[y][x] = white
    
    # PNG signature
    png_signature = b'\x89PNG\r\n\x1a\n'
    
    # IHDR chunk
    ihdr_data = struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)
    ihdr = b'IHDR' + ihdr_data
    ihdr_crc = struct.pack('>I', zlib.crc32(ihdr))
    ihdr_chunk = struct.pack('>I', len(ihdr_data)) + ihdr + ihdr_crc
    
    # IDAT chunk - convert pixel grid to raw data
    raw_data = b''
    for row in pixels:
        raw_data += b'\x00'  # Filter type
        for pixel in row:
            raw_data += bytes(pixel)
    
    compressed_data = zlib.compress(raw_data, 9)
    idat = b'IDAT' + compressed_data
    idat_crc = struct.pack('>I', zlib.crc32(idat))
    idat_chunk = struct.pack('>I', len(compressed_data)) + idat + idat_crc
    
    # IEND chunk
    iend = b'IEND'
    iend_crc = struct.pack('>I', zlib.crc32(iend))
    iend_chunk = struct.pack('>I', 0) + iend + iend_crc
    
    # Write PNG file
    with open(filename, 'wb') as f:
        f.write(png_signature + ihdr_chunk + idat_chunk + iend_chunk)
    
    print(f"Created {filename} ({size}x{size}) - calculator style")

def create_bmp_ico(size, ico_filename):
    """Create a proper ICO file with BMP data using icon128 proportions"""
    
    # Colors (RGBA format for pixel grid)
    navy = (0, 40, 85, 255)
    green = (16, 185, 129, 255)
    white = (255, 255, 255, 255)
    
    # Create pixel grid
    pixels = [[navy for _ in range(size)] for _ in range(size)]
    
    # Use icon128 proportions scaled to current size
    # icon128: border=18 (14%), padding=16 (12.5%), display_height=12 (9.4%), 
    # button_size=8 (6.25%), button_spacing=4 (3.1%)
    border = max(1, int(size * 0.14))
    padding = max(1, int(size * 0.125))
    display_height = max(1, int(size * 0.094))
    button_size = max(1, int(size * 0.0625))
    button_spacing = max(1, int(size * 0.031))
    
    # Draw border
    for i in range(border):
        for x in range(size):
            pixels[i][x] = green
            pixels[size-1-i][x] = green
        for y in range(size):
            pixels[y][i] = green
            pixels[y][size-1-i] = green
    
    # Display area
    display_top = border + padding
    display_left = border + padding
    display_right = size - display_left
    
    for y in range(display_top, min(display_top + display_height, size)):
        for x in range(display_left, min(display_right, size)):
            if y < size and x < size:
                pixels[y][x] = green
    
    # Calculator buttons (3x3 grid)
    button_area_top = display_top + display_height + padding // 2
    
    for row in range(3):
        for col in range(3):
            btn_y = button_area_top + row * (button_size + button_spacing)
            btn_x = display_left + col * (button_size + button_spacing)
            
            for dy in range(button_size):
                for dx in range(button_size):
                    y = btn_y + dy
                    x = btn_x + dx
                    if y < size and x < size:
                        pixels[y][x] = white
    
    # Build BMP data (bottom-up)
    bmp_data = b''
    for row in reversed(pixels):
        for pixel in row:
            # BGRA format
            bmp_data += bytes([pixel[2], pixel[1], pixel[0], pixel[3]])
    
    # ICO header
    header = struct.pack('<HHH', 0, 1, 1)  # reserved, type, count
    
    # Directory entry
    width = size if size < 256 else 0
    height = size if size < 256 else 0
    bmp_size = 40 + len(bmp_data)  # BITMAPINFOHEADER + pixel data
    offset = 6 + 16  # header + directory entry
    
    directory = struct.pack('<BBBBHHII',
        width,      # width
        height,     # height  
        0,          # color count
        0,          # reserved
        1,          # color planes
        32,         # bits per pixel
        bmp_size,   # size of image data
        offset      # offset to image data
    )
    
    # BITMAPINFOHEADER
    bmp_header = struct.pack('<IIIHHIIIIII',
        40,         # header size
        size,       # width
        size * 2,   # height (doubled for ICO)
        1,          # planes
        32,         # bits per pixel
        0,          # compression (BI_RGB)
        len(bmp_data),  # image size
        0,          # x pixels per meter
        0,          # y pixels per meter
        0,          # colors used
        0           # important colors
    )
    
    # Write ICO file
    with open(ico_filename, 'wb') as f:
        f.write(header)
        f.write(directory)
        f.write(bmp_header)
        f.write(bmp_data)
    
    print(f"Created {ico_filename} ({size}x{size}) - BMP-based ICO")

# Create calculator icons
sizes = [16, 32, 48, 128, 192, 512]
for size in sizes:
    create_calculator_icon(size, f'icons/icon{size}.png')

# Create favicon.ico using icon128 proportions at 48x48 for better clarity
create_bmp_ico(48, 'favicon.ico')

print("\nAll calculator icons created successfully!")
