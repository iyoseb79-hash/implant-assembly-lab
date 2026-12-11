import { useId } from "react";
import type { CompleteAsset, Shape } from "./types";

type Paint = { light: string; metal: string; ink: string; accent: string; fill: string };
function Piece({ shape, paint: p }: { shape: Shape; paint: Paint }) {
  const ink = p.ink;
  if (shape === "crown") return <g stroke={ink} strokeWidth="1.7"><path d="M18 43C10 29 13 17 22 13c8-4 13 0 18 0 8 0 12-4 20-1 12 4 13 17 5 31l-6 14c-2 6-7 9-13 9H34c-8 0-12-4-14-12Z" fill={p.light}/><path d="M22 20c7 8 12 5 18 3 6-2 12 1 20-4M23 46c9 8 27 9 37 0" fill="none" opacity=".45"/></g>;
  if (shape === "implant") return <g stroke={ink} strokeWidth="1.7"><path d="M20 13h40v9l-5 39-8 8H33l-8-8-5-39Z" fill={p.metal}/><path d="M20 22h40M20 29l39-5M21 37l37-5M23 45l33-5M24 53l31-5M25 61l29-5M32 65l18-3M33 15h14" fill="none" strokeLinecap="round"/></g>;
  if (shape === "screw") return <g stroke={ink} strokeWidth="1.7"><path d="M28 12h24l2 7-8 7v37l-6 5-6-5V26l-8-7Z" fill={p.metal}/><path d="M27 19h26m-19 19 12-3m-12 9 12-3m-12 9 12-3m-12 9 12-3m-12 9 12-3m-10-44h8" fill="none" strokeLinecap="round"/></g>;
  if (shape === "abutment") return <g stroke={ink} strokeWidth="1.7"><path d="M29 17h22l6 30 9 8v8H14v-8l9-8Z" fill={p.metal}/><path d="M15 54h50m-41-8h31M35 20h10" fill="none"/></g>;
  if (shape === "cement") return <g stroke={ink} strokeWidth="1.7"><path d="M18 56Q18 22 40 21t22 35h-8q-2-27-14-27t-14 27Z" fill={p.accent}/><path d="M19 61h42" strokeDasharray="3 4" opacity=".5"/></g>;
  return <g stroke={ink} strokeWidth="1.7"><path d="M23 28q0-15 17-15t17 15v11H23Zm9 11h16v24H32Z" fill={p.metal}/><path d="M23 32h34m-25 15h16m-16 6h16" fill="none"/></g>;
}

export function PartArt({ shape, className }: { shape: Shape; className?: string }) {
  const id = useId();
  const p = { light: `url(#${id})`, metal: `url(#${id})`, ink: "#644782", accent: "#f4cf83", fill: "white" };
  return <svg viewBox="0 0 80 80" aria-hidden="true" className={className}><defs><linearGradient id={id}><stop stopColor="#e1d1f0"/><stop offset=".5" stopColor="#fff"/><stop offset="1" stopColor="#ccbbe0"/></linearGradient></defs><Piece shape={shape} paint={p}/></svg>;
}

export function HeroArt() {
  return <svg className="hero-art" viewBox="0 0 450 250" aria-hidden="true">
    <g fill="none" stroke="#cdb9e2" strokeWidth="1" opacity=".35"><circle cx="260" cy="136" r="98"/><circle cx="260" cy="136" r="117" strokeDasharray="3 7"/><path d="M39 136h390M260 3v245M55 42h350M55 218h350M96 23v207M390 23v207" strokeDasharray="3 6"/></g>
    <g transform="translate(125 51) scale(2.4) rotate(-13 40 40)"><Piece shape="crown" paint={{ light: "#f8edf9", metal: "white", ink: "#a488ba", accent: "white", fill: "white" }}/></g>
    <g transform="translate(300 73) scale(1.55) rotate(18 40 40)"><Piece shape="implant" paint={{ light: "white", metal: "#b499ce", ink: "#604779", accent: "white", fill: "white" }}/></g>
    <g stroke="#e7d4f8" fill="none" opacity=".75"><path d="M85 82h25m-12-12v24m278 86h22m-11-11v22M118 193h23l29-20m143-94 18-21h34"/><circle cx="119" cy="193" r="3"/><circle cx="365" cy="58" r="3"/></g>
  </svg>;
}

export function CompleteArt({ asset, section }: { asset: CompleteAsset; section: boolean }) {
  const id = useId();
  const cement = asset.layers.includes("cement");
  const highlight = "#b56213";
  return <figure className="specimen">
    <svg viewBox="0 0 230 228" role="img" aria-label={section ? `단면: ${asset.label} 강조` : "조립이 끝난 모형의 외형"}>
      <defs><linearGradient id={id}><stop stopColor="#b5a2c9"/><stop offset=".45" stopColor="#fcf9ff"/><stop offset="1" stopColor="#b29bc6"/></linearGradient></defs>
      <path d="M115 12v202M30 153h170" stroke="#aa97bc" strokeDasharray="3 6"/>
      <path d="M37 155q19-20 47-13h62q28-7 47 13v29H37Z" fill="#eee5f3"/>
      <g transform="translate(63 108) scale(1.3)"><Piece shape="implant" paint={{ light: "white", metal: `url(#${id})`, ink: "#685380", accent: "white", fill: "white" }}/></g>
      <path d="M77 112C63 100 50 76 54 57c3-16 18-26 34-25 10 1 17 5 27 5s17-4 27-5c16-1 31 9 34 25 4 19-9 43-23 55l-12 23H89Z" fill="#fffcfa" stroke="#705487" strokeWidth="2"/>
      <path d="M70 54q19 15 45 4 26 11 45-4" fill="none" stroke="#bba9c7" strokeWidth="1.5"/>
      {section && (cement ? <>
        <path d="M85 130l7-26 10-20h26l10 20 7 26Z" fill="#c7b3da" stroke="#705487" strokeWidth="2"/>
        <path d="M80 127 89 98l10-19h32l10 19 9 29" fill="none" stroke={highlight} strokeWidth="5" strokeLinecap="round"/>
        <path d="M110 106h10v52h-10z" fill="#f4edf8" stroke="#705487" strokeWidth="2"/><path d="m110 143 10-3m-10 10 10-3" stroke="#705487"/>
        <path d="M149 119h34l13-13" fill="none" stroke={highlight} strokeWidth="1.6"/><circle cx="197" cy="105" r="4" fill={highlight}/>
      </> : <>
        <path d="M100 47h30l-5 31h-20Z" fill="#eee5f3" stroke="#705487" strokeWidth="1.5" strokeDasharray="3 3"/>
        <path d="M104 77h22v8l-6 6v70l-5 5-5-5V91l-6-6Z" fill="#f6d49c" stroke={highlight} strokeWidth="2.5"/>
        <path d="m110 139 10-3m-10 10 10-3m-10 10 10-3m-6-72h8m2 32h53l15-15" stroke={highlight} strokeWidth="1.6" fill="none"/><circle cx="197" cy="103" r="4" fill={highlight}/>
      </>)}
    </svg>
    {section && <figcaption><span aria-hidden="true"/> {asset.label}</figcaption>}
  </figure>;
}
