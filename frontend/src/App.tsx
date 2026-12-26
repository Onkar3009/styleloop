import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Customers from "./pages/Customers";
import CustomerDetail from "./pages/CustomerDetail";
import Simulator from "./pages/Simulator";
import ProductStudio from "./pages/ProductStudio";
import ModelReport from "./pages/ModelReport";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/customers/:id" element={<CustomerDetail />} />
        <Route path="/simulator" element={<Simulator />} />
        <Route path="/studio" element={<ProductStudio />} />
        <Route path="/models" element={<ModelReport />} />
      </Routes>
    </Layout>
  );
}
