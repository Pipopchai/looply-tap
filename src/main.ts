import './styles.css'
import { registerSW } from 'virtual:pwa-register'

// The app screens still run from the migrated prototype script (public/legacy/app.js).
// It is being moved into typed modules under src/ step by step.
registerSW({ immediate: true })
