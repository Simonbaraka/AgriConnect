import { useState, useEffect } from 'react'
import { checkAPIHealth } from './api/api'

import './App.css'

function App() {
  const [apiResponse, setApiResponse] = useState(null)
  const [apiError, setApiError] = useState('')


  useEffect(() => {
  const testAPIConnection = async () => {
    try {
      const data = await checkAPIHealth()
      setApiResponse(data)
      setApiError('')
    } catch (err) {
      console.log(err)
      setApiResponse(null)
      setApiError('Unable to connect to the backend.')
    }
  }

  testAPIConnection()
}, [])

  return (
   <div className="api-status">
        <h2>AgriConnect Backend Status</h2>

        {apiResponse ? (
          <div>
            <p> Status: Connected </p>
            <p>{apiResponse.message}</p>
            <p>Environment: {apiResponse.environment}</p>
          </div>
        ) : apiError ? (
          <p>{apiError}</p>
        ) : (
          <p>Checking backend connection...</p>
        )}
      </div>
        )
}

export default App
