# hamzamazmath-98.github.io

Portfolio of Hamza Azmath, revenue operations analyst. Every figure on the page is calculated live from the same inputs as the original Excel and Power BI models.

Plain HTML, CSS and JavaScript. There is nothing to install or build.

| File | What it does |
|---|---|
| `index.html` | All the text |
| `css/style.css` | Layout and both colour themes (the variables at the top) |
| `js/model.js` | The finance: forecast, DCF, market sizing, kiosk, deals |
| `js/field.js` | The 3D valuation skyline |
| `js/sketch.js` | Draw-your-own forecast |
| `js/kiosk.js` | Coffee kiosk break-even |
| `js/flow.js` | Pipeline to cash chart |

Run it locally from this folder, then open http://localhost:8000:

    python -m http.server

Check the maths against the figures in the original workbooks:

    node --test tests/model.test.mjs
