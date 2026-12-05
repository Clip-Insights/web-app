import { RouterProvider } from 'react-router-dom'
import router from './routes/routes.jsx'
import './App.css'
// Inter in every weight the UI uses (normal, medium, semibold, bold). Without
// 500, `font-medium` text silently falls back to 400.
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";


function App() {

  return (
    <div className='font-primary'>
      <RouterProvider router={router} />
    </div>
  )
}

export default App
