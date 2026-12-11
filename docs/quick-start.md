# Plotter Studio quick start

Plotter Studio is a browser-based CAM/editor for pen plotters. Geometry editing, image tracing, job preparation and G-code generation run in the browser. The document is autosaved locally.

## First setup — EasyDraw V3 MakerQ A3

New documents start with the **EasyDraw V3 MakerQ · A3** profile selected. Open **Machine settings** in the Inspector and confirm it shows a 350 × 230 mm bed, bottom-left origin and 115200 baud. Connect the plotter by USB from a Chromium-based browser on a secure context (HTTPS or localhost). Choose **Connect** and select the board's serial port.

Use the pen test controls before plotting on valuable paper. Servo pulse scaling can vary between GRBL builds, so confirm that S75 safely raises the pen and S0 lowers it on your actual controller.

The included EasyDraw preset uses the requested commands: pen up **M3 S75**, pen down **M3 S0**, and a 0.5-second settle dwell. Both draw and travel feed defaults are 1800 mm/min. Homing is disabled; the job's work zero is established at the operator's current machine position. Verify the machine origin and travel direction before running a full sheet.

## Prepare a drawing

- Import SVG or DXF for editable vector geometry at its source dimensions.
- Import a PDF to rasterize one selected page, then choose an image tracing method in the Image inspector.
- Import PNG/JPEG or paste a screenshot, then use contours for boundaries, centerline for thin line art, or hatch/scanline methods for tonal art.
- Open **Document → Starter templates** for a pen calibration sheet, registration frame, engineering grid or technical drawing sheet. Templates are inserted as editable geometry and saved with the current document.

## Preview and plot

1. Fit and arrange the artwork inside the machine bed.
2. Choose **Preview** to inspect the optimized order, travel moves and pen-up/pen-down paths.
3. Connect the machine and use the live plot controls, or export G-code for another sender.
4. Start with a low-value test sheet. Stay near the machine during the job and keep the emergency stop/power switch accessible.

## Import and export notes

PDF import is currently raster-based rather than vector extraction. SVG and DXF are the preferred formats for crisp technical linework. Export supports SVG, vector PDF and PNG; G-code output uses the active machine profile.


## Building and deploying this fork

The Rust geometry engine is compiled to WebAssembly during the normal build. On a local machine,
install the Rust stable toolchain, the `wasm32-unknown-unknown` target and `wasm-pack`, then run
`npm ci` followed by `npm run build`.

The Vercel project uses `scripts/vercel-build.sh` to bootstrap Rust and wasm-pack in its Node build
image, runs the production build, then runs the Vitest suite. The GitHub Actions CI workflow also installs these
tools explicitly. The first Vercel preview is a separate project from the upstream Kurvengefahr site.
