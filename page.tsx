 "use client";

import { useMemo, useState } from "react";
import { Search, UserRound, Play, BookmarkPlus, Sparkles, Film, Tv, Compass, Globe2, ChevronRight, Menu, X } from "lucide-react";

type Movie = { id:number; title:string; year:number; genre:string; rating:string; type:"Movie"|"Series"; image:string; description:string };
const movies: Movie[] = [
  {id:1,title:"Interstellar",year:2014,genre:"Sci-Fi",rating:"8.7",type:"Movie",image:"https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",description:"A team of explorers travel beyond this galaxy to discover whether mankind has a future among the stars."},
  {id:2,title:"Dune: Part Two",year:2024,genre:"Adventure",rating:"8.5",type:"Movie",image:"https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",description:"Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family."},
  {id:3,title:"The Batman",year:2022,genre:"Action",rating:"7.8",type:"Movie",image:"https://image.tmdb.org/t/p/w500/74xTEgt7R36Fpooo50r9T25onhq.jpg",description:"When a sadistic killer leaves behind a trail of clues, Batman begins an investigation into Gotham's corruption."},
  {id:4,title:"Arcane",year:2021,genre:"Animation",rating:"9.0",type:"Series",image:"https://image.tmdb.org/t/p/w500/fqldf2t8ztc9aiwn3k6mlX3tvRT.jpg",description:"Amid the stark discord between twin cities, two sisters fight on opposite sides of a brewing war."},
 {id:5,title:"The Last of Us",year:2023,genre:"Drama",rating:"8.7",type:"Series",image:"https://image.tmdb.org/t/p/w500/uDgy6hy.list.jpg",description:"A hardened survivor takes charge of a 14-year-old girl who may be humanity's last hope."},
 {id:6,title:"Spider-Man: Across the Spider-Verse",year:2023,genre:"Animation",rating:"8.6",type:"Movie",image:"https://image.tmdb.org/t/p/w500/8Vt6mWEReuy4Of61Lnj5Xj.jpg",description:"Miles Morales catapults across the multiverse, where he encounters a team of Spider-People."}
];
const copy = {
  en: {home:"Home",movies:"Movies",series:"Series",universe:"Universe",explore:"Explore",tag:"YOUR NEXT STORY STARTS HERE",headline:"Discover Your Next Story.",sub:"A universe of movies and series, curated for every mood.",exploreNow:"Explore now",surprise:"Surprise me",trending:"Trending now",popular:"Popular series",hidden:"Hidden gems",mood:"Explore by mood",search:"Search movies, series...",all:"All",action:"Action",scifi:"Sci-Fi",drama:"Drama",animation:"Animation",adventure:"Adventure",view:"View details",saved:"Added to your list",footer:"A world of stories."},
  bn: {home:"হোম",movies:"মুভি",series:"সিরিজ",universe:"ইউনিভার্স",explore:"এক্সপ্লোর",tag:"তোমার পরবর্তী গল্পের শুরু এখানে",headline:"খুঁজে নাও তোমার পরবর্তী গল্প।",sub:"প্রতিটি মুডের জন্য সাজানো মুভি ও সিরিজের এক বিশাল জগৎ।",exploreNow:"এখনই ঘুরে দেখো",surprise:"চমকে দাও",trending:"এখন ট্রেন্ডিং",popular:"জনপ্রিয় সিরিজ",hidden:"লুকানো রত্ন",mood:"মুড অনুযায়ী খুঁজুন",search:"মুভি, সিরিজ খুঁজুন...",all:"সব",action:"অ্যাকশন",scifi:"সাই-ফাই",drama:"ড্রামা",animation:"অ্যানিমেশন",adventure:"অ্যাডভেঞ্চার",view:"বিস্তারিত",saved:"তোমার তালিকায় যোগ হয়েছে",footer:"গল্পের এক পৃথিবী।"}
};
type Lang = "en"|"bn";

export default function Home() {
  const [lang,setLang] = useState<Lang>("en");
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("All");
  const [active,setActive] = useState<Movie|null>(null);
  const [saved,setSaved] = useState<number[]>([]);
  const [notice,setNotice] = useState("");
  const [mobile,setMobile] = useState(false);
  const t = copy[lang];
  const shown = useMemo(()=>movies.filter(m=>(filter==="All" || m.type===filter || m.genre===filter) && m.title.toLowerCase().includes(query.toLowerCase())),[filter,query]);
  const surprise = () => { const m=movies[Math.floor(Math.random()*movies.length)]; setActive(m); };
  const add = (id:number) => { setSaved(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]); setNotice(t.saved); setTimeout(()=>setNotice(""),1800); };
  return <main>
    <header className="nav">
      <a className="brand" href="#">CINEMORA<span>.</span></a>
      <nav className={mobile?"navlinks open":"navlinks"}>
        <a className="selected" href="#home">{t.home}</a><a href="#catalog">{t.movies}</a><a href="#catalog" onClick={()=>setFilter("Series")}>{t.series}</a><a href="#universe">{t.universe}</a>
      </nav>
      <div className="navright">
        <label className="search"><Search size={17}/><input value={query} onChange={e=>{setQuery(e.target.value);document.getElementById("catalog")?.scrollIntoView({behavior:"smooth"});}} placeholder={t.search}/></label>
        <button className="lang" onClick={()=>setLang(lang==="en"?"bn":"en")}><Globe2 size={16}/>{lang==="en"?"বাংলা":"EN"}</button>
        <button className="iconbtn" aria-label="Profile"><UserRound size={19}/></button>
        <button className="iconbtn mobilemenu" onClick={()=>setMobile(!mobile)} aria-label="Menu">{mobile?<X/>:<Menu/>}</button>
      </div>
    </header>

    <section className="hero" id="home">
      <div className="heroShade"></div><div className="heroContent">
        <div className="eyebrow"><Sparkles size={14}/>{t.tag}</div>
        <h1>{t.headline}</h1><p>{t.sub}</p>
        <div className="heroActions"><a className="primary" href="#catalog"><Compass size={17}/>{t.exploreNow}</a><button className="secondary" onClick={surprise}><Sparkles size={17}/>{t.surprise}</button></div>
        <div className="heroMeta"><span>✦ CURATED DISCOVERY</span><span>•</span><span>ENDLESS STORIES</span></div>
      </div>
      <div className="heroPoster"><img src={movies[1].image} alt="Featured film poster"/><div className="posterCaption"><span>FEATURED PICK</span><b>Dune: Part Two</b><small>2024 · Sci-Fi / Adventure</small></div></div>
    </section>

    <section className="quick">
      <div><span className="quickIcon"><Film/></span><b>Movies</b><small>Explore the big screen</small></div>
      <div><span className="quickIcon cyan"><Tv/></span><b>Series</b><small>Stories worth staying for</small></div>
      <div><span className="quickIcon gold"><Sparkles/></span><b>Hidden gems</b><small>Find your next favorite</small></div>
    </section>

    <section className="section" id="catalog">
      <div className="sectionHead"><div><span className="kicker">THE COLLECTION</span><h2>{t.trending}<i>.</i></h2><p>Handpicked stories for your watchlist.</p></div><a href="#catalog" className="textLink">{t.explore} <ChevronRight size={16}/></a></div>
      <div className="filters">{["All","Movie","Series","Action","Sci-Fi","Drama","Animation","Adventure"].map(f=><button key={f} className={filter===f?"chip active":"chip"} onClick={()=>setFilter(f)}>{f==="All"?t.all:f==="Movie"?t.movies:f==="Series"?t.series:f==="Sci-Fi"?t.scifi:f==="Action"?t.action:f==="Drama"?t.drama:f==="Animation"?t.animation:t.adventure}</button>)}</div>
      <div className="grid">{shown.map(m=><article className="movie" key={m.id}><button className="poster" onClick={()=>setActive(m)}><img src={m.image} alt={`${m.title} poster`} loading="lazy"/><span className="rating">★ {m.rating}</span><span className="posterType">{m.type}</span><span className="hoverPlay"><Play fill="currentColor"/></span></button><div className="movieInfo"><div><h3>{m.title}</h3><p>{m.year} <span>·</span> {m.genre}</p></div><button className={saved.includes(m.id)?"save saved":"save"} onClick={()=>add(m.id)} aria-label="Add to watchlist"><BookmarkPlus size={18}/></button></div></article>)}</div>
      {shown.length===0&&<div className="empty">No titles found. Try another search.</div>}
    </section>

    <section className="mood" id="universe"><div><span className="kicker">DISCOVER DIFFERENTLY</span><h2>{t.mood}<i>.</i></h2><p>Pick a feeling. Find a story that fits.</p></div><div className="moods">{[{e:"😊",n:"Feel-good",g:"Adventure"},{e:"🌌",n:"Mind-bending",g:"Sci-Fi"},{e:"🖤",n:"Dark & intense",g:"Action"},{e:"🥹",n:"Heartfelt",g:"Drama"}].map(x=><button key={x.n} onClick={()=>{setFilter(x.g);document.getElementById("catalog")?.scrollIntoView({behavior:"smooth"});}}><span>{x.e}</span><b>{x.n}</b><small>Explore mood <ChevronRight size={13}/></small></button>)}</div></section>

    <section className="bottomBanner"><div><span className="kicker">THE CINEMORA UNIVERSE</span><h2>One place.<br/><em>Endless stories.</em></h2><p>Your next favorite is only a discovery away.</p></div><button className="secondary" onClick={surprise}><Sparkles size={17}/>{t.surprise}</button></section>
    <footer><a className="brand" href="#">CINEMORA<span>.</span></a><p>{t.footer} <span>© 2026 CINEMORA</span></p><div><a href="#home">Home</a><a href="#catalog">Explore</a><a href="#universe">Universe</a></div></footer>

    {notice&&<div className="toast">{notice}</div>}
    {active&&<div className="modalBackdrop" onClick={()=>setActive(null)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setActive(null)}><X/></button><img src={active.image} alt={active.title}/><div className="modalText"><span className="kicker">{active.type} · {active.year} · ★ {active.rating}</span><h2>{active.title}</h2><p>{active.description}</p><button className="primary" onClick={()=>add(active.id)}><BookmarkPlus size={17}/> Add to watchlist</button><small className="disclaimer">Discovery preview only. Availability and playback links will be added through licensed providers.</small></div></div></div>}
  </main>;
}
