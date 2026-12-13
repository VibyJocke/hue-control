# Hue Control

An entirely frontend-based web interface for controlling Philips Hue lights. The browser talks directly to your Hue Bridge; there is no application server or backend.

![Hue Control interface preview](assets/hue-control-preview.png)

GitHub Actions uses Node.js only at build time to package the static files into `dist/`, then deploys them to GitHub Pages when changes are pushed to `main`. No Node.js process runs when using the deployed site. Enable GitHub Pages in the repository settings and select **GitHub Actions** as the build and deployment source.

## Build

Install Node.js 24 and run:

```sh
npm run build
```

The static site is written to `dist/`. Deploy that directory to any static hosting provider. To connect automatically, add your bridge address and Hue API username as query parameters to the deployed page:

```text
https://your-static-site.example/?hueIp=http%3A%2F%2F192.168.1.2&username=YOUR_HUE_API_USERNAME
```

The page also lets you enter those values manually. It discovers lights and scenes, and provides on/off, brightness, and color controls where supported, plus scene activation.

The Hue username is an API credential. Putting it in a URL can expose it in browser history, bookmarks, screenshots, and copied links; use a trusted browser and avoid sharing the full URL. The app does not save credentials or send them to an application server: Hue API requests go directly from the browser to the configured bridge. Local `settings.cfg` files are not used by this web app.

Your browser must be able to reach the bridge on the local network, and the bridge must allow browser cross-origin requests. Browsers can also block insecure HTTP bridge requests from an HTTPS-hosted page. If the browser reports a network, mixed-content, or CORS error, check browser developer tools and your bridge/network configuration.
