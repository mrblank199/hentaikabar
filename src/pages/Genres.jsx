import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {parseGenres} from '../lib/utils'
const colors=['from-fuchsia-600/30 to-violet-900/20','from-rose-600/30 to-orange-900/20','from-sky-600/30 to-indigo-900/20','from-amber-500/30 to-red-900/20']
export default function Genres(){
 const [movies,setMovies]=useState(null)
 useEffect(()=>{supabase.from('public_movies').select('id,genre').then(({data})=>setMovies(data||[]))},[])
 const items=useMemo(()=>{const counts=new Map();(movies||[]).forEach(m=>parseGenres(m.genre).forEach(g=>counts.set(g,(counts.get(g)||0)+1)));return [...counts].sort((a,b)=>b[1]-a[1])},[movies])
 return <main className="max-w-7xl mx-auto px-3 py-7 space-y-6"><div><p className="text-pink text-xs font-bold tracking-[.25em] uppercase">Find your vibe</p><h1 className="text-3xl font-black mt-1">Explore Genres</h1><p className="text-sm text-gray-400 mt-1">Choose a category and discover titles from the library.</p></div>
 {!movies?<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">{Array.from({length:8},(_,i)=><div key={i} className="h-28 rounded-2xl skeleton"/>)}</div>:<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">{items.map(([name,count],i)=><Link key={name} to={`/browse?genre=${encodeURIComponent(name)}`} className={`group min-h-32 rounded-2xl border border-white/10 bg-gradient-to-br ${colors[i%colors.length]} p-5 flex flex-col justify-between hover:border-pink/50 hover:-translate-y-0.5 transition`}><span className="text-2xl opacity-70">✦</span><span><b className="text-lg">{name}</b><span className="block text-xs text-gray-400 mt-1">{count} {count===1?'title':'titles'}</span></span></Link>)}</div>}
 {movies&&items.length===0&&<p className="text-gray-400">No genres have been added yet.</p>}</main>
}
