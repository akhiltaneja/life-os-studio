"use client";

import { useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { CalendarDays, Coffee, Grid2X2, Link2, List, Plus, Search, Star, Table2 } from "lucide-react";
import { coffeeDisplayName } from "@/lib/coffee-catalog";
import { coffeePriceLabel, coffeeTimelineDate, type CoffeeBean } from "@/lib/coffee-db";
import { AddBeanModal } from "./AddBeanModal";
import { CoffeeCover, CoffeePhotoPreview } from "./CoffeeCover";
import { CoffeeProductLink } from "./CoffeeProductLink";
import styles from "./coffee.module.css";

const CoffeeAnalytics = dynamic(() => import("./CoffeeAnalytics").then(m => m.CoffeeAnalytics), {
  loading: () => <p role="status">Loading insights…</p>,
});
const filters = ["All coffees", "Favorites", "Buy again", "Espresso"] as const;
const layouts = [
  { id: "timeline", label: "Timeline", icon: CalendarDays },
  { id: "gallery", label: "Gallery", icon: Grid2X2 },
  { id: "compact", label: "Compact", icon: List },
  { id: "table", label: "Table", icon: Table2 },
] as const;
const monthFormat = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });
const dayFormat = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
const entryDateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const equipment = [
  {
    name: "De’Longhi Dedica Duo",
    detail: "EC890 · Espresso machine",
    image: "/coffee-equipment/delonghi-ec890.png",
    width: 500,
    height: 649,
    url: "https://caffenacoffee.com/products/delonghi-dedica-duo-ec890-1gr-espresso-machine-with-cold-brew",
  },
  {
    name: "Timemore Chestnut C5 ESP",
    detail: "Black · Manual grinder",
    image: "/coffee-equipment/timemore-c5-esp-black.png",
    width: 480,
    height: 480,
    url: "https://somethingsbrewing.in/products/timemore-chestnut-c5-esp-black",
  },
] as const;

const equipmentSection = <section className={styles.equipment} aria-labelledby="coffee-equipment">
  <div className={styles.sectionHeader}><h2 id="coffee-equipment">Coffee equipment</h2></div>
  <ul className={styles.equipmentGrid}>
    {equipment.map(item => <li key={item.name} className={styles.equipmentCard}>
        <CoffeePhotoPreview src={item.image} name={item.name} className={styles.equipmentPhoto}>
          <Image src={item.image} width={item.width} height={item.height} alt="" unoptimized />
        </CoffeePhotoPreview>
        <span className={styles.equipmentCopy}><strong>{item.name}</strong><span>{item.detail}</span></span>
        <a href={item.url} target="_blank" rel="noopener noreferrer" className={styles.productLink} title="Equipment listing" aria-label={`${item.name} listing (opens in a new tab)`}><Link2 size={15} aria-hidden="true" /></a>
    </li>)}
  </ul>
</section>;

function BeanEntry({ bean }: { bean: CoffeeBean }) {
  const date = coffeeTimelineDate(bean);
  const meta = [bean.country, bean.processing, bean.weight ? `${bean.weight} g` : null].filter(Boolean);
  return <article className={styles.bean}>
    <CoffeeCover bean={bean} className={styles.photo} />
    <span className={styles.beanCopy}>
      <span className={styles.coffeeBrand}>{bean.roaster}</span>
      <strong>{coffeeDisplayName(bean)}</strong>
      {meta.length ? <small>{meta.join(" · ")}</small> : null}
    </span>
    <span className={styles.beanAside}>
      {date ? <time dateTime={date}>{dayFormat.format(new Date(date))}</time> : null}
      {bean.rating_overall != null ? <span className={styles.rating}><Star size={12} aria-hidden="true" /> {bean.rating_overall.toFixed(1)}</span> : null}
      {bean.buy_again ? <small>Buy again</small> : bean.is_favorite ? <small>Favorite</small> : null}
    </span>
    <CoffeeProductLink bean={bean} />
  </article>;
}

function GalleryCard({ bean }: { bean: CoffeeBean }) {
  const date = coffeeTimelineDate(bean);
  const notes = bean.tasting_notes?.filter(Boolean).slice(0, 3) ?? [];
  const description = [bean.country, bean.processing, bean.roast_level, bean.weight ? `${bean.weight} g` : null].filter(Boolean).join(" · ");
  return <article className={styles.galleryCard}>
    <div className={styles.galleryDetails}>
      <CoffeeCover bean={bean} className={styles.galleryPhoto} />
      <span className={styles.galleryCopy}>
        <span className={styles.coffeeBrand}>{bean.roaster}</span>
        <strong>{coffeeDisplayName(bean)}</strong>
        {description ? <span className={styles.galleryMeta}>{description}</span> : null}
        {bean.purchased_from ? <span className={styles.galleryMeta}>From {bean.purchased_from}</span> : null}
        {notes.length ? <span className={styles.tastingNotes}>{notes.map((note, index) => <span key={`${note}-${index}`}>{note}</span>)}</span> : null}
      </span>
    </div>
    <div className={styles.galleryFooter}>
      {date ? <time dateTime={date}>{entryDateFormat.format(new Date(date))}</time> : <span>Undated</span>}
      {bean.price != null ? <span>{coffeePriceLabel(bean)}</span> : null}
      {bean.rating_overall != null ? <span className={styles.rating} aria-label={`Rated ${bean.rating_overall} out of 5`}><Star size={13} aria-hidden="true" /> {bean.rating_overall.toFixed(1)}</span> : null}
      <CoffeeProductLink bean={bean} />
    </div>
  </article>;
}

export function CoffeeDashboard({ initialBeans, canEdit = false, lockControl }: { initialBeans: CoffeeBean[]; canEdit?: boolean; lockControl?: ReactNode }) {
  const [beans, setBeans] = useState(initialBeans);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<typeof filters[number]>("All coffees");
  const [layout, setLayout] = useState<typeof layouts[number]["id"]>("timeline");
  const [roaster, setRoaster] = useState("");
  const [sort, setSort] = useState<"latest" | "rated" | "name">("latest");
  const [showInsights, setShowInsights] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const roasters = useMemo(() => [...new Set(beans.map(bean => bean.roaster.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [beans]);
  const visibleBeans = useMemo(() => {
    const query = search.trim().toLowerCase();
    return beans.filter(bean =>
      (!query || [coffeeDisplayName(bean), bean.roaster, bean.country, bean.processing, ...(bean.tasting_notes ?? [])].some(value => value?.toLowerCase().includes(query))) &&
      (!roaster || bean.roaster.trim() === roaster) &&
      (filter !== "Favorites" || bean.is_favorite) &&
      (filter !== "Buy again" || bean.buy_again) &&
      (filter !== "Espresso" || (bean.rating_espresso ?? 0) >= 4)
    ).sort((a, b) =>
      (layout !== "timeline" && sort === "rated" ? (b.rating_overall ?? -1) - (a.rating_overall ?? -1) : 0) ||
      (layout !== "timeline" && sort === "name" ? a.name.localeCompare(b.name) : 0) ||
      (coffeeTimelineDate(b) ?? "").localeCompare(coffeeTimelineDate(a) ?? "") ||
      b.created_at.localeCompare(a.created_at)
    );
  }, [beans, filter, layout, roaster, search, sort]);
  const groups = useMemo(() => {
    if (layout !== "timeline") return [];
    const result = new Map<string, CoffeeBean[]>();
    for (const bean of visibleBeans) {
      const month = coffeeTimelineDate(bean)?.slice(0, 7) ?? "";
      const matches = result.get(month);
      if (matches) matches.push(bean);
      else result.set(month, [bean]);
    }
    return [...result];
  }, [layout, visibleBeans]);

  return <div className={styles.journal}>
    <header className={styles.masthead}>
      <div className={styles.kicker}><Coffee size={16} aria-hidden="true" /> Life OS / Coffee</div>
      <div className={styles.heroRow}>
        <div>
          <h1>Coffee journal</h1>
          <p>Every coffee tried, with tasting notes, photos, and product links where available.</p>
        </div>
        <div className={styles.heroActions}>
          {canEdit ? <button type="button" className={styles.primary} onClick={() => setIsAddOpen(true)}><Plus size={17} /> Log a coffee</button> : null}
          {lockControl}
        </div>
      </div>
    </header>

    {equipmentSection}

    <section className={styles.collection} aria-labelledby="coffee-section">
      <div className={styles.sectionHeader}>
        <h2 id="coffee-section">{showInsights ? "Tasting insights" : "Your collection"}</h2>
        <div className={styles.switcher} role="group" aria-label="Coffee journal section">
          <button type="button" aria-pressed={!showInsights} onClick={() => setShowInsights(false)}>Collection</button>
          <button type="button" aria-pressed={showInsights} onClick={() => setShowInsights(true)}>Insights</button>
        </div>
      </div>
      {showInsights ? (beans.length ? <CoffeeAnalytics beans={beans} /> : <p className={styles.empty}>Log a coffee to see tasting insights.</p>) : <>
        <div className={styles.toolbar}>
          <label className={styles.search}>
            <Search size={16} aria-hidden="true" />
            <input type="search" aria-label="Search coffee collection" placeholder="Find a bean, roaster, or tasting note" value={search} onChange={event => setSearch(event.target.value)} />
          </label>
          <div className={styles.switcher} role="group" aria-label="Collection layout">
            {layouts.map(({ id, label, icon: Icon }) => <button type="button" key={id} aria-label={label} title={label} aria-pressed={layout === id} onClick={() => setLayout(id)}><Icon size={17} aria-hidden="true" /></button>)}
          </div>
        </div>
        <div className={styles.filterRow}>
          <div className={styles.filters} role="group" aria-label="Filter coffees">
            {filters.map(value => <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value}</button>)}
          </div>
          <div className={styles.selects}>
            <select aria-label="Filter by roaster" value={roaster} onChange={event => setRoaster(event.target.value)}>
              <option value="">All roasters</option>
              {roasters.map(name => <option key={name}>{name}</option>)}
            </select>
            {layout !== "timeline" ? <select aria-label="Sort coffees" value={sort} onChange={event => setSort(event.target.value as typeof sort)}>
              <option value="latest">Newest first</option><option value="rated">Highest rated</option><option value="name">Name A–Z</option>
            </select> : null}
          </div>
        </div>
        <p role="status" className={styles.resultCount}>{visibleBeans.length} {visibleBeans.length === 1 ? "entry" : "entries"}{visibleBeans.length !== beans.length ? ` of ${beans.length}` : ""}</p>
        {!visibleBeans.length ? <div className={styles.empty}>
          <Coffee size={24} aria-hidden="true" />
          <h3>{beans.length ? "No matching coffees" : "Your coffee journal is empty"}</h3>
          <p>{beans.length ? "Try a different search or clear the filters." : "Log a bean to save its details and your tasting notes."}</p>
          {beans.length || canEdit ? <button type="button" className={styles.primary} onClick={() => {
            if (!beans.length) setIsAddOpen(true);
            else { setSearch(""); setFilter("All coffees"); setRoaster(""); }
          }}>{beans.length ? "Clear filters" : "Log a coffee"}</button> : null}
        </div> : layout === "timeline" ? <div className={styles.timeline}>
          {groups.map(([month, entries]) => <section key={month} className={styles.month} aria-labelledby={`coffee-month-${month || "undated"}`}>
            <div className={styles.monthHeader}>
              <h3 id={`coffee-month-${month || "undated"}`}>{month ? monthFormat.format(new Date(month + "-01")) : "Undated"}</h3>
              <span>{entries.length} {entries.length === 1 ? "entry" : "entries"}</span>
            </div>
            <div className={styles.gallery}>{entries.map(bean => <GalleryCard key={bean.id} bean={bean} />)}</div>
          </section>)}
        </div> : layout === "table" ? <table className={styles.table}>
          <thead><tr><th scope="col">Coffee</th><th scope="col">Origin</th><th scope="col">Price</th><th scope="col">Rating</th></tr></thead>
          <tbody>{visibleBeans.map(bean => <tr key={bean.id}>
            <td><span className={styles.coffeeBrand}>{bean.roaster}</span><strong>{coffeeDisplayName(bean)}</strong> <CoffeeProductLink bean={bean} /></td>
            <td>{bean.country || "—"}</td><td>{coffeePriceLabel(bean) || "—"}</td><td>{bean.rating_overall?.toFixed(1) ?? "—"}</td>
          </tr>)}</tbody>
        </table> : <div className={layout === "gallery" ? styles.gallery : styles.compact}>
          {visibleBeans.map(bean => layout === "gallery"
            ? <GalleryCard key={bean.id} bean={bean} />
            : <BeanEntry key={bean.id} bean={bean} />)}
        </div>}
      </>}
    </section>
    {canEdit ? <AddBeanModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} onSaved={bean => {
      setBeans(current => [bean, ...current]);
      setIsAddOpen(false);
      setShowInsights(false);
      setSearch("");
      setFilter("All coffees");
      setRoaster("");
    }} /> : null}
  </div>;
}
