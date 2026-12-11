# PDF import

Plotter Studio imports PDF pages as raster source images. Page rendering is performed locally in your browser with Mozilla PDF.js; the PDF file and rendered page are not uploaded to a server.

1. Choose **Document → Import…** and select a PDF.
2. Choose the page and set its longest edge in millimetres. The page is kept at its original aspect ratio and fitted inside the active machine bed.
3. Inspect the preview and import the page.
4. Select the imported image and use the Image inspector to choose a conversion method:
   - **Contours** for traced boundaries and outline drawings.
   - **Centerline** for thin line-art and technical drawings.
   - **Hatch / pressure hatch** for tonal engraving.
   - **Scanlines, contour map, TSP, flow field, spiral** for other stylized outputs.

PDF pages are rendered to PNG at a target of 8 pixels/mm (about 203 dpi), capped at 4 megapixels and a 4096-pixel longest edge to keep browser memory use predictable. Rendering is raster, not vector extraction: text, fills and line art become pixels before tracing. For clean vector geometry, use SVG or DXF import where available.

The PDF.js module is loaded from the version-pinned jsDelivr package pdfjs-dist@4.10.38 when PDF import is first used. An internet connection is required the first time this feature is used in a browser profile. The PDF bytes are only passed to that local browser runtime.
