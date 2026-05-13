import { BrowserRouter, Routes, Route } from 'react-router-dom'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<div>Login App</div>} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
