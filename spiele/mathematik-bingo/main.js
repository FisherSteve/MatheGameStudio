import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js'
import React from './vendor/react.js'
import { createRoot } from './vendor/react-dom.js'
import '../../src/ui/foundation.css'
import './vendor/utilities.css'
import './style.css'
import '../../src/ui/touch-input.js'
import { App } from './app.jsx'

createRoot(document.getElementById('root')).render(React.createElement(App))
