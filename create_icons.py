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
    
    # Add border with more padding
    border = max(2, size // 20) + 10
    for i in range(border):
        for x in range(size):
            pixels[i][x] = green
            pixels[size-1-i][x] = green
        for y in range(size):
            pixels[y][i] = green
            pixels[y][size-1-i] = green
    
    # Display area (smaller, with much more margin)
    padding = max(4, size // 6)
    display_top = border + padding
    display_height = max(2, size // 8)
    display_left = border + padding
    display_right = size - display_left
    
    for y in range(display_top, display_top + display_height):
        for x in range(display_left, display_right):
            if y < size and x < size:
                pixels[y][x] = green
    
    # Calculator buttons (3x3 grid, much smaller)
    button_area_top = display_top + display_height + max(2, size // 16)
    button_size = max(2, size // 16)
    button_spacing = max(1, size // 32)
    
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

# Create calculator icons
sizes = [16, 48, 128, 192, 512]
for size in sizes:
    create_calculator_icon(size, f'icons/icon{size}.png')

print("\nAll calculator icons created successfully!")
