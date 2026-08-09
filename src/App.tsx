import { Navigate, Route, Routes } from 'react-router-dom'
import { Floor } from './pages/Floor'
import { Home } from './pages/Home'
import { Ops } from './pages/Ops'
import { Order } from './pages/Order'
import { Shop } from './pages/Shop'
import { Distribute } from './pages/Distribute'
import { Youtube } from './pages/Youtube'
import './styles/app.css'

export default function App() {
  return (
    <div className="shell">
      <div className="atmosphere" aria-hidden />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/shop/:productId" element={<Shop />} />
        <Route path="/order/:orderId" element={<Order />} />
        <Route path="/ops" element={<Ops />} />
        <Route path="/floor" element={<Floor />} />
        <Route path="/youtube" element={<Youtube />} />
        <Route path="/distribute" element={<Distribute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}
