# Enrollment Module Frontend

Angular frontend for the Enrollment System. The app talks to Laravel through `/api` and uses `proxy.conf.json` during local development so you do not need to hardcode `127.0.0.1:8000` in the frontend.

## Local Startup

1. Start the Laravel API in `../enrollment_api`:

```bash
php artisan serve --host=127.0.0.1 --port=8000
```

2. Start the Angular frontend in this folder:

```bash
npm install
npm start
```

3. Open:

```text
http://localhost:4200
```

## Scripts

```bash
npm start
```

Runs the Angular dev server with the Laravel proxy enabled.

```bash
npm run start:open
```

Runs the dev server and opens the browser.

```bash
npm run build
```

Creates a production build in `dist/enrollment_module`.

```bash
npm test
```

Runs the Angular unit tests.

## API Integration

- Frontend base URL: `src/app/core/api.config.ts`
- Development proxy: `proxy.conf.json`
- Backend API root during local dev: `http://127.0.0.1:8000/api`

For production, configure your web server or reverse proxy so `/api` points to the Laravel backend.
