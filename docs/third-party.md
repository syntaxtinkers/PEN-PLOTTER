# Third-party runtime components

## PDF.js

PDF import uses Mozilla's PDF.js browser distribution, package pdfjs-dist@4.10.38, loaded on demand from jsDelivr. PDF.js is licensed under Apache License 2.0. The application does not bundle or modify PDF.js.

- Project: https://github.com/mozilla/pdf.js
- License: https://github.com/mozilla/pdf.js/blob/master/LICENSE
- Distribution: https://www.jsdelivr.com/package/npm/pdfjs-dist

PDF content is processed in the browser. The only network request introduced by PDF import is the version-pinned PDF.js runtime and its worker script; the user's PDF file is not sent to the CDN.
