# MAKERX

## Development

Run `npm run dev` to start Vite and the upload API. The Custom Design page sends each model and its design details to `POST /api/designs`.

The Custom Design page includes a starter form configurator and a link to the full 3D Studio in a new tab. The studio opens empty and supports adding vessels, blocks, cylinders, spheres, cones, rings, pyramids, capsules and wedges; moving, rotating, resizing, recoloring, duplicating and deleting objects; and uploading the assembled STL with its design manifest.

Uploads are stored privately in `uploads/designs` as a model file and a matching JSON record. STL, OBJ and 3MF files up to 50 MB are accepted. The browser-generated STL is uploaded automatically when the customer has not selected a separate model file.

## Production

Run `npm run build`, then `npm start` with `NODE_ENV=production`. The Express server serves the built website and the upload API on the same port. Set `MAKERX_UPLOAD_DIR` to a persistent private storage path before deploying; the default local folder may be temporary on managed or serverless hosts.
