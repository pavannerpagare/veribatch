import { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [serverStatus, setServerStatus] = useState("Checking...");

  useEffect(() => {
    async function checkServer() {
      try {
        const response = await fetch("/api/health");

        if (!response.ok) {
          throw new Error("Server request failed");
        }

        const data = await response.json();

        setServerStatus(
          `$DIL2 | Database: $DIL3`
        );
      } catch (error) {
        setServerStatus("Backend connection failed");
      }
    }

    checkServer();
  }, []);

  return (
    <main className="app">
      <h1>VeriBatch</h1>

      <p>Smart Data Validation and Bulk Import Platform</p>

      <div className="status">
        <strong>System Status</strong>
        <p>{serverStatus}</p>
      </div>
    </main>
  );
}

export default App;