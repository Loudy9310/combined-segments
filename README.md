# Combined segments

A clickable prototype of a "Combined segments" section for an advertising data platform. A user joins segments of different data owners with Include / Exclude groups, sees the size and the maximum CPM before saving, and makes the result available to selected DSPs.

**Open it:** https://loudy9310.github.io/combined-segments/

## All data is made up

Users, segments, data owners, DSPs, prices and request counts are synthetic. The page generates a fixed pool of 250,000 fictional users in the browser and really counts unions, intersections and exclusions on it. There is no backend, and nothing is sent anywhere. Changes are kept in the `localStorage` of your browser.

## What to try

- Create a combined segment, edit `SEG-0112`, turn it off, duplicate it.
- Click the user name in the header to switch between two demo accounts (a filled table and an empty one) or to reset the demo data.
- Switch the interface language with EN / UA.

## Run locally

Plain HTML, CSS and JavaScript modules, no build step. Serve the folder with any static server and open it in a browser:

```
npx serve .
```

## Structure

- `js/app.js` - state, routing and actions
- `js/model.js` - table, period, preset and validation rules
- `js/views.js` - page, pop-up and menu templates
- `js/calc.js`, `js/worker.js` - counting in a Web Worker
- `js/store.js` - demo state and `localStorage`
- `js/ui.js` - templates, DOM updates and formatting
- `data/` - counting engine, demo data and texts
