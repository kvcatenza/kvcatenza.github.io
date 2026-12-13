# Kent Vincent Catenza, personal site

Live at https://kvcatenza.github.io

Plain HTML, CSS and JavaScript. No build step and no dependencies. Fonts load from Google Fonts.

## Preview locally

```powershell
python -m http.server 8765
```

Open http://localhost:8765

## Publish

The `main` branch of the `kvcatenza.github.io` repository is served by GitHub Pages. Push to `main` and the site updates in a minute or two.

## Structure

- `index.html`: all page content (overview sections and the detail panels)
- `css/tokens.css`: colours, fonts and radii for dark and light themes
- `css/app.css`: layout and components
- `js/core.js`: theme switch, sidebar, command palette (Ctrl+K), panel routing
- `js/sims.js`: lake explorer, yield estimate, wind and PUE models, ERP phases
- `js/logic.js`: pure data and calculations (tested)
- `js/g-*.js` + `css/g-*.css`: one module per graphic (hero animation, career graphics, data-centre schematic, floating PV cutaway, ERP flow, 3D enclosure, Project Spark demo, project cards)

## Tests

```powershell
npm test
```

Needs Node 20 or newer; no installs.
