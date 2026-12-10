import { Component } from 'react'

export default class WatchErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('Watch page crashed while rendering:', error, info?.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="mx-auto max-w-xl p-8 text-center">
          <h1 className="mb-2 text-xl font-bold text-white">ဒီစာမျက်နှာကို ဖွင့်မရသေးပါ</h1>
          <p className="mb-5 text-sm text-gray-400">
            ပြသမှုအတွင်း အမှားတစ်ခု ဖြစ်သွားပါတယ်။ ပြန်စမ်းကြည့်ပါ သို့မဟုတ် ပင်မစာမျက်နှာကို ပြန်သွားပါ။
          </p>
          <div className="flex justify-center gap-3">
            <button type="button" onClick={() => window.location.reload()} className="pill bg-pink px-4 py-2">
              ပြန်စမ်းမယ်
            </button>
            <a href="/" className="pill bg-white/10 px-4 py-2">Home ပြန်သွားမယ်</a>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}
