
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { embeddedGuideKind } from '@/utils/guideSnapshot'
import { initPerformanceOptimizations } from '@/utils/performanceOptimizer'

// Initialize performance optimizations
initPerformanceOptimizations();

// App is needed on every single route, so lazy-loading it here bought no
// bundle-size savings — it just added a sequential chunk fetch before any
// page (including the LCP-critical homepage hero) could start rendering.
const root = createRoot(document.getElementById("root")!);
const render = () => root.render(<App />);

// On a prerendered guide, fetch the page's chunk before the first render, so
// the finished static guide stays on screen instead of a spinner.
const guide = embeddedGuideKind();
if (guide) {
  (guide === 'hotel' ? import('@/pages/ArticleDetail') : import('@/pages/RestaurantDetail')).then(render, render);
} else {
  render();
}
