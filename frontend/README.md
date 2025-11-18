# PharmTrack Frontend

React-based Progressive Web App (PWA) for pharmacy sales and inventory management in Ghana. Designed for offline-first operation with automatic background sync.

## Features

- **Offline-First**: Records sales even without internet connection
- **Progressive Web App**: Installable on mobile devices
- **Real-time Sync**: Automatic background sync when connection returns
- **Mobile-Optimized**: Touch-friendly interface for phone use
- **Low Stock Alerts**: Visual warnings for low inventory items
- **Payment Methods**: Support for Cash and Mobile Money (MoMo)
- **Sales Dashboard**: Today's summary and weekly breakdown for owners
- **Role-Based Access**: Different views for owners and attendants

## Prerequisites

- Node.js 18+ and npm
- Backend API running (see main README)

## Installation

```bash
# Install dependencies
npm install

# Create environment file
cp .env.example .env

# Edit .env and set your backend API URL
# VITE_API_URL=http://localhost:8000
```

## Development

```bash
# Start development server
npm run dev

# Open http://localhost:5173
```

The development server includes:
- Hot module replacement (HMR)
- Fast refresh
- Detailed error messages

## Building for Production

```bash
# Build optimized production bundle
npm run build

# Preview production build locally
npm run preview
```

The production build:
- Minifies JavaScript and CSS
- Generates service worker for offline support
- Creates PWA manifest
- Optimizes assets

## Project Structure

```
frontend/
├── public/              # Static assets
├── src/
│   ├── components/      # Reusable UI components
│   │   ├── Header.jsx
│   │   ├── ProtectedRoute.jsx
│   │   └── SyncStatus.jsx
│   ├── contexts/        # React contexts
│   │   └── AuthContext.jsx
│   ├── pages/           # Page components
│   │   ├── Login.jsx
│   │   ├── SalesEntry.jsx
│   │   └── Dashboard.jsx
│   ├── services/        # API and data services
│   │   ├── api.js       # Axios HTTP client
│   │   ├── db.js        # IndexedDB wrapper
│   │   └── syncService.js
│   ├── App.jsx          # Main app component
│   ├── main.jsx         # Entry point
│   └── index.css        # Global styles
├── package.json
├── vite.config.js       # Vite configuration
└── tailwind.config.js   # TailwindCSS configuration
```

## Key Technologies

- **React 18**: UI framework with hooks
- **Vite**: Fast build tool and dev server
- **TailwindCSS**: Utility-first CSS framework
- **React Query**: Server state management
- **React Router**: Client-side routing
- **IndexedDB (idb)**: Offline data storage
- **Axios**: HTTP client with interceptors
- **Lucide React**: Icon library
- **Vite PWA Plugin**: Service worker generation

## Offline Functionality

The app uses IndexedDB to store sales when offline:

1. **Sales Entry**: Records sale to local IndexedDB if no connection
2. **Queue Display**: Shows pending offline sales count
3. **Auto Sync**: Background service checks connection every 30 seconds
4. **Manual Sync**: User can trigger sync via SyncStatus component
5. **Conflict Resolution**: Backend uses UUID to prevent duplicates

## Authentication

JWT tokens are stored in localStorage:
- Access token: 24 hours expiry
- Refresh token: 30 days expiry
- Automatic refresh on 401 responses

## Environment Variables

```env
VITE_API_URL=http://localhost:8000  # Backend API URL
```

## Browser Support

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Mobile Safari iOS 14+
- Chrome Android 90+

## PWA Installation

On mobile devices:
1. Open app in browser
2. Tap "Add to Home Screen"
3. App installs as standalone application

## Testing Offline Mode

1. Open DevTools → Network tab
2. Select "Offline" from throttling dropdown
3. Record a sale - it saves to IndexedDB
4. Go back online
5. Sale automatically syncs to backend

## Common Issues

**Build fails with memory error:**
```bash
NODE_OPTIONS=--max-old-space-size=4096 npm run build
```

**Port 5173 already in use:**
```bash
# Edit vite.config.js and change server.port
```

**IndexedDB not working:**
- Check browser privacy settings
- Private/incognito mode may block IndexedDB
- Some browsers require HTTPS for PWA features

## Performance

- Initial bundle size: ~200KB gzipped
- Service worker caches all assets
- Code splitting by route
- Lazy loading of components
- Debounced product search

## License

Proprietary - All rights reserved
