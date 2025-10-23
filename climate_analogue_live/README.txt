Climate Analogue & Species Selector - Updated package
====================================================

Files:
- index.html : Single-page app
- app.js     : Client-side JS (module) with geocoding and climate normals fetch

How to use locally:
- Best: host with a simple HTTP server
  python -m http.server 8000
  then open http://localhost:8000 in your browser
- Or upload the extracted folder to Netlify Drag & Drop: https://app.netlify.com/drop

Notes:
- This app uses Nominatim (OpenStreetMap) for geocoding and Open-Meteo climate API for 1991-2020 normals.
- Auto-Fill fetches mean annual temp and total precipitation from monthly normals and fills the form.
- For future projections (2050), you will need to integrate climate model projections (CMIP6 / UKCP). This prototype fills baseline climate using real datasets.
