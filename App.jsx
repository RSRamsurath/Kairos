import { useState } from 'react'
import AuthScreen      from './components/AuthScreen'
import SetupScreen     from './components/SetupScreen'
import InterviewScreen from './components/InterviewScreen'
import SummaryScreen   from './components/SummaryScreen'

export default function App() {
  const [screen,    setScreen]    = useState('auth')   // auth | setup | interview | summary
  const [authData,  setAuthData]  = useState(null)
  const [config,    setConfig]    = useState(null)
  const [summary,   setSummary]   = useState(null)

  function handleAuth(data) {
    setAuthData(data)
    setScreen('setup')
  }

  function handleSetupDone(cfg) {
    setConfig(cfg)
    setScreen('interview')
  }

  function handleSessionEnd(data) {
    setSummary(data)
    setScreen('summary')
  }

  function handleRestart() {
    setSummary(null)
    setConfig(null)
    setScreen('setup')
  }

  return (
    <>
      {screen === 'auth'      && <AuthScreen onAuth={handleAuth} />}
      {screen === 'setup'     && <SetupScreen user={authData?.display_name} knowledge={authData?.knowledge_profile} onStart={handleSetupDone} />}
      {screen === 'interview' && <InterviewScreen config={config} onEnd={handleSessionEnd} />}
      {screen === 'summary'   && <SummaryScreen data={summary} onRestart={handleRestart} />}
    </>
  )
}