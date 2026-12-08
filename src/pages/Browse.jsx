import {useEffect,useMemo,useState} from 'react'
import {useSearchParams,Link} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {parseGenres} from '../lib/utils'
import MovieCard,{CardSkeleton} from '../components/MovieCard'
export default function Browse(){
 const [params,setParams]=useSearchParams(); const [movies,setMovies]=useState(null)
 const genre=params.get('genre')||'All',type=params.get('type')||'all',sort=params.get('sort')||'newest',q=(params.get('q')||'').trim().toLowerCase()
 useEffect(()=>{let active=true;supabase.from('public_movies').select('*').then(({data})=>{if(active)setMovies(data||[])});return()=>{active=false}},[])
 const genres=useMemo(()=>['All',...new Set((movies||[]).flatMap(m=>parseGenres(m.genre)))],[movies])
 const results=useMemo(()=>{const a=(movies||[]).filter(m=>(genre==='All'||parseGenres(m.genre).some(g=>g.toLowerCase()===genre.toLowerCase()))&&(type==='all'||(type==='series'?m.content_type==='SERIES':m.content_type!=='SERIES'))&&(!q||m.title.toLowerCase().includes(q)||(m.genre||'').toLowerCase().includes(q)));return a.sort((x,y)=>sort==='trending'?(y.views||0)-(x.views||0):sort==='az'?x.title.localeCompare(y.title):new Date(y.created_at)-new Date(x.created_at))},[movies,genre,type,sort,q])
 const update=(k,v)=>{const n=Object.fromEntries(params);if(v==='All'||v==='all'||!v)delete n[k];else n[k]=v;setParams(n)}
 return <main className="max-w-7xl mx-auto px-3 py-7 space-y-6"><div><p className="text-pink text-xs font-bold tracking-[.25em] uppercase">Discover your next watch</p><h1 className="text-3xl font-black mt-1">Browse Library</h1><p className="text-sm text-gray-400 mt-1">Explore movies and series by genre, popularity and release date.</p></div>
 <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">{genres.map(g=><button key={g} onClick={()=>update('genre',g)} className={`pill border ${genre===g?'bg-pink border-pink text-white':'border-white/15 text-gray-300'}`}>{g}</button>)}</div>
 <div className="flex flex-wrap items-center gap-2">{['all','movie','series'].map(v=><button key={v} onClick={()=>update('type',v)} className={`px-4 py-2 rounded-lg text-xs font-bold capitalize ${type===v?'bg-white text-black':'bg-white/5 text-gray-300'}`}>{v==='all'?'All titles':v}</button>)}
 <div className="ml-auto flex items-center gap-2"><label className="text-xs text-gray-500">Sort</label><select value={sort} onChange={e=>update('sort',e.target.value)} className="bg-card border border-white/10 rounded-lg px-3 py-2 text-xs outline-none"><option value="newest">Recently added</option><option value="trending">Most viewed</option><option value="az">A – Z</option></select></div></div>
 <div className="flex justify-between"><h2 className="font-bold">{genre==='All'?'All titles':genre} <span className="text-gray-500 font-normal">({movies?results.length:'…'})</span></h2><Link to="/genres" className="text-xs text-pink">All genres →</Link></div>
 <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">{!movies?Array.from({length:12},(_,i)=><CardSkeleton key={i}/>):results.map(m=><MovieCard key={m.id} movie={m}/>)}</div>{movies&&results.length===0&&<p className="text-center text-gray-400 py-16">No titles match these filters.</p>}</main>
}
