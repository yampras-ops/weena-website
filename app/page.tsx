"use client";

import { useEffect, useMemo, useState } from "react";
import { trips, type Trip } from "./trip-data";
import { tripMedia } from "./trip-media";


const countryNames: Record<string, string> = {
  TH: "ไทย", CN: "จีน", VN: "เวียดนาม", NP: "เนปาล", LA: "ลาว",
  MM: "เมียนมา", ID: "อินโดนีเซีย", JP: "ญี่ปุ่น", KZ: "คาซัคสถาน",
  MY: "มาเลเซีย", HK: "ฮ่องกง",
};

const forms = {
  "ต่างประเทศ": "https://forms.gle/3gBxbRzB8h6pCiUX9",
  "ในประเทศ": "https://forms.gle/VmqBhkGDQyjJrQKJ7",
};

const roundPricePattern = /\s*\((?:ปี\s+\d{4}\s+ราคา\s+)?(\d{1,3}(?:,\d{3})+)(?:\s*บาท(?:\/ท่าน)?)?\)/;

function travelRounds(dates: string) {
  return dates.split("·").map((round) => ({
    date: round.replace(roundPricePattern, "").trim(),
    price: round.match(roundPricePattern)?.[1],
  })).filter(({ date }) => date);
}

function tripStatus(trip: Trip) {
  return trip.privateGroupMinimum
    ? `รับเฉพาะ Private Group ตั้งแต่ ${trip.privateGroupMinimum} ท่านขึ้นไป`
    : "รอรอบใหม่";
}

function tripDateSummary(trip: Trip) {
  const rounds = travelRounds(trip.dates);
  const dates = rounds.slice(0, 2).map(({ date }) => date).join(" · ");
  return dates ? dates + (rounds.length > 2 ? ` · อีก ${rounds.length - 2} รอบ` : "") : tripStatus(trip);
}

function startingPrice(trip: Trip) {
  if (!trip.dates) return trip.privateGroupMinimum ? "สอบถามราคาแบบกลุ่ม" : "รอยืนยันราคา";
  const prices = travelRounds(trip.dates)
    .map(({ price }) => price || trip.price)
    .filter((price): price is string => Boolean(price));
  return prices.length
    ? `฿${Math.min(...prices.map((price) => Number(price.replaceAll(",", "")))).toLocaleString("en-US")}`
    : "รอยืนยันราคา";
}

function TravelRoundDetails({ trip }: { trip: Trip }) {
  const rounds = travelRounds(trip.dates);
  const differentPrices = rounds.filter(({ price }) => price && price !== trip.price);

  return (
    <dl>
      <div className="travel-rounds">
        <dt>รอบเดินทาง</dt>
        <dd>
          {rounds.length ? (
            <ul className="travel-round-list" role="list">
              {rounds.map(({ date }, index) => <li key={index}>{date}</li>)}
            </ul>
          ) : tripStatus(trip)}
        </dd>
      </div>
      <div><dt>ราคาเริ่มต้น</dt><dd>{startingPrice(trip)}{startingPrice(trip).startsWith("฿") && " / ท่าน"}</dd></div>
      {!!differentPrices.length && (
        <div className="travel-rounds">
          <dt>ราคาตามรอบ</dt>
          <dd>
            <ul className="travel-round-list" role="list">
              {differentPrices.map(({ date, price }, index) => (
                <li key={index}>{date}<br />฿{price} / ท่าน</li>
              ))}
            </ul>
          </dd>
        </div>
      )}
    </dl>
  );
}

const recommendedTripNames = ["หุบเขาเสือกระโจน", "ภูเขาหิมะหย่าลา", "Kowloon Peak", "Mardi Himal", "ฮาร์บิน", "สี่ดรุณี ปี้เผิงโกว"];

const hiddenTripNames = new Set(["ป่าลับ"]);
const availableTrips = Array.from(
  trips
    .filter((trip) => !hiddenTripNames.has(trip.name))
    .reduce((byName, trip) => {
      const current = byName.get(trip.name);
      if (!current) {
        byName.set(trip.name, trip);
      }
      return byName;
    }, new Map<string, Trip>())
    .values(),
);

function TripCard({ trip, onOpen }: { trip: Trip; onOpen: (trip: Trip) => void }) {
  const cover = tripMedia[trip.name]?.[0];
  return (
    <article className="trip-card">
      <button
        className={`trip-visual ${cover ? "has-photo" : ""}`}
        onClick={() => onOpen(trip)}
        aria-label={`ดูรายละเอียด ${trip.name}`}
        style={cover ? { backgroundImage: `url("${cover}")` } : undefined}
      >
        <span className="country-mark">{trip.code}</span>
        {!cover && <span className="visual-mountain" />}
        {!cover && <span className="image-status">รอรูปจาก PDF / Boss</span>}
      </button>
      <div className="trip-body">
        <div className="trip-kicker">{trip.place || countryNames[trip.code]}</div>
        <h3><button className="trip-title-button" onClick={() => onOpen(trip)}>{trip.name}</button></h3>
        <p className="dates">{tripDateSummary(trip)}</p>
        <div className="price-row">
          <div><small>เริ่มต้น</small><strong>{startingPrice(trip)}</strong></div>
          <button className="details-button" onClick={() => onOpen(trip)}>รายละเอียด</button>
        </div>
      </div>
    </article>
  );
}

export default function Home() {
  const [active, setActive] = useState<"ทั้งหมด" | "ต่างประเทศ" | "ในประเทศ">("ทั้งหมด");
  const [columns, setColumns] = useState<2 | 3 | 4>(2);
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("weena-trip-columns"));
      if (saved === 2 || saved === 3 || saved === 4) setColumns(saved);
    } catch { /* Browsing still works when storage is unavailable. */ }
  }, []);
  const chooseColumns = (value: 2 | 3 | 4) => {
    setColumns(value);
    try { localStorage.setItem("weena-trip-columns", String(value)); } catch { /* Keep this session's choice. */ }
  };
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Trip | null>(null);
  const searchTrips = (value: string, moveToResults = false) => {
    setQuery(value);
    if (moveToResults && value.trim()) {
      window.setTimeout(() => document.getElementById("trips")?.scrollIntoView({ behavior: "smooth" }), 120);
    }
  };
  const visibleTrips = useMemo(() => availableTrips.filter((trip) => {
    const typeMatch = active === "ทั้งหมด" || trip.type === active;
    const word = `${trip.name} ${trip.place || ""} ${countryNames[trip.code]}`.toLowerCase();
    return typeMatch && word.includes(query.trim().toLowerCase());
  }), [active, query]);

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Weena Tour หน้าแรก">
          <span className="brand-wordmark">Weena</span>
          <span className="brand-divider" />
          <span className="brand-caption">NATURE · ADVENTURE · MEMORIES</span>
        </a>
        <nav>
          <a href="#trips">ทริปทั้งหมด</a>
          <a href="#company">เกี่ยวกับเรา</a>
          <a className="line-link" href="https://lin.ee/WcSB5VV" target="_blank" rel="noreferrer">LINE @weena2d1n</a>
        </nav>
      </header>

      <section className="hero" id="top">
        <img className="hero-cover" src="/weena-cover.png" alt="เข้าป่า Two Days One Night Trip และ Weena ท่ามกลางวิวภูเขา" />
        <div className="hero-shade" />
        <div className="hero-search-panel">
          <div className="hero-search-copy">
            <span>FIND YOUR NEXT JOURNEY</span>
            <h1>ค้นหาทริปที่อยากไป</h1>
          </div>
          <label className="hero-search">
            <span>⌕</span>
            <input
              value={query}
              onChange={(e) => searchTrips(e.target.value, true)}
              placeholder="พิมพ์ชื่อทริป ประเทศ หรือจังหวัด เช่น อู่กง, เชียงใหม่"
              aria-label="ค้นหาทริปจากหน้าปก"
            />
            <b>{availableTrips.length} TRIPS</b>
          </label>
        </div>
      </section>

      <section className="pinned-promos" aria-labelledby="recommended-title">
        <div className="promo-heading">
          <div>
            <p className="eyebrow">OUR TOP PICKS</p>
            <h2 id="recommended-title">แนะนำที่สุด</h2>
          </div>
          <p>เส้นทางแนะนำจาก Weena เลือกทริปที่ใช่ แล้วดูรายละเอียดก่อนออกเดินทาง</p>
        </div>
        <div className="promo-grid">
          {recommendedTripNames.map((tripName) => {
            const trip = availableTrips.find((item) => item.name === tripName);
            if (!trip) return null;
            const promoCover = tripMedia[trip.name]?.[0];
            return (
              <article className="promo-card" key={trip.name}>
                <button
                  className={`promo-image ${promoCover ? "has-photo" : ""}`}
                  style={promoCover ? { backgroundImage: `url("${promoCover}")` } : undefined}
                  onClick={() => setSelected(trip)}
                  aria-label={`ดูรายละเอียด ${trip.name}`}
                >
                  <span className="pin-badge">แนะนำ</span>
                  {!promoCover && <span className="promo-image-note">รอรูปประกอบทริป</span>}
                </button>
                <div className="promo-info">
                  <div>
                    <p>{trip.place || countryNames[trip.code]} · {trip.type}</p>
                    <h3>{trip.name}</h3>
                    <span>{tripDateSummary(trip)}</span>
                  </div>
                  <div className="promo-price">
                    <strong>{startingPrice(trip)}</strong>
                    <button onClick={() => setSelected(trip)}>ดูรายละเอียด →</button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="trip-directory" id="trips">
        <div className="toolbar">
          <div className="tabs">
            {(["ทั้งหมด", "ต่างประเทศ", "ในประเทศ"] as const).map((tab) => (
              <button key={tab} className={active === tab ? "active" : ""} onClick={() => setActive(tab)}>
                {tab}
              </button>
            ))}
          </div>
          <p className="toolbar-note">ดูทริปทั้งหมด หรือใช้ช่องค้นหาบนภาพหน้าปก</p>
        </div>
        <div className="directory-controls">
          <div className="result-note" aria-live="polite">แสดง {visibleTrips.length} จาก {availableTrips.length} เส้นทาง</div>
          <div className="grid-options" role="group" aria-label="รูปแบบการแสดงผล">
            <span>รูปแบบการแสดงผล</span>
            {([2, 3, 4] as const).map((value) => (
              <button key={value} aria-label={`แสดง ${value} คอลัมน์`} aria-pressed={columns === value} onClick={() => chooseColumns(value)}>{value}</button>
            ))}
          </div>
        </div>
        <div className={`trip-grid mobile-columns-${columns}`}>
          {visibleTrips.map((trip, index) => <TripCard key={`${trip.name}-${index}`} trip={trip} onOpen={setSelected} />)}
        </div>
        {!visibleTrips.length && <div className="empty">ไม่พบเส้นทางที่ค้นหา ลองใช้คำค้นอื่นอีกครั้ง</div>}
      </section>

      <section className="booking-band">
        <div>
          <p className="eyebrow">READY TO GO?</p>
          <h2>กรอกฟอร์มจองทริป</h2>
          <p>เลือกแบบฟอร์มให้ตรงกับประเภททริป ทีม Weena จะติดต่อกลับเพื่อยืนยันรอบและรายละเอียด</p>
        </div>
        <div className="booking-actions">
          <a href={forms["ต่างประเทศ"]} target="_blank" rel="noreferrer">ฟอร์มทริปต่างประเทศ <span>↗</span></a>
          <a href={forms["ในประเทศ"]} target="_blank" rel="noreferrer">ฟอร์มทริปไทย <span>↗</span></a>
        </div>
      </section>

      <section className="company" id="company">
        <div className="company-title">
          <p className="eyebrow">TRUSTED PARTNERSHIP</p>
          <h2>เที่ยวอย่างมั่นใจ<br />ถูกต้องตามกฎหมาย</h2>
          <div className="license">ใบอนุญาตประกอบธุรกิจนำเที่ยว<br /><strong>51/01141</strong></div>
        </div>
        <div className="company-copy">
          <p className="lead">บริษัท เข้าป่า Two Days One Night Trip ร่วมกับ Sichuan Jitu Holiday International Travel Agency Co., Ltd. บริษัทนำเที่ยวชั้นนำในประเทศจีนที่บริหารงานด้วยมาตรฐานสากล</p>
          <p>เราสร้างความร่วมมือระยะยาวและยกระดับมาตรฐานการบริการ โดยมุ่งเน้นความโปร่งใสและดำเนินธุรกิจอย่างถูกต้องตามกฎหมาย 100% มีสำนักงานและระบบบริหารงานร่วมกับพาร์ตเนอร์ต่างประเทศอย่างชัดเจน</p>
          <p><strong>Weena</strong> ตัวแทนบริษัท เข้าป่า Two Days One Night Trip รับจัดทริปท่องเที่ยว เดินป่า ทริปชิล Road trip และ Family trip ทั้ง Group, Private และ Joiner</p>
          <div className="contact-row">
            <a href="tel:0829287466"><span>โทรศัพท์</span>082-928-7466 (วีนา)</a>
            <a href="https://lin.ee/WcSB5VV" target="_blank" rel="noreferrer"><span>LINE OA</span>@weena2d1n</a>
          </div>
        </div>
      </section>

      <section className="trip-reviews" aria-labelledby="trip-reviews-heading">
        <style>{`
          .trip-reviews { padding: 28px 5vw 36px; background: var(--paper, #f7f8f4); border-top: 1px solid var(--line); }
          .trip-reviews-inner { max-width: 1500px; margin: 0 auto; }
          .trip-reviews h2 { margin: 0 0 12px; color: var(--ink); font-size: clamp(20px, 2.5vw, 29px); }
          .trip-review-photos { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x proximity; padding: 4px 4px 12px; margin: 0 -4px; }
          .trip-review-photos a { display: block; flex: 0 0 clamp(112px, 14vw, 158px); aspect-ratio: 4 / 5; overflow: hidden; border-radius: 10px; background: #e3e9e2; scroll-snap-align: start; }
          .trip-review-photos a:focus-visible { outline: 2px solid var(--green, #28583e); outline-offset: 2px; }
          .trip-review-photos img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center 60%; }
        `}</style>
        <div className="trip-reviews-inner">
          <h2 id="trip-reviews-heading">ภาพรีวิวจากทริป</h2>
          <div className="trip-review-photos">
            {Array.from({ length: 18 }, (_, index) => {
              const number = String(index + 1).padStart(2, "0");
              const src = `/weena-review-${number}.webp`;
              return (
                <a key={src} href={src} target="_blank" rel="noreferrer" aria-label={`เปิดภาพรีวิวที่ ${index + 1} ในแท็บใหม่`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" loading="lazy" decoding="async" />
                </a>
              );
            })}
          </div>
        </div>
      </section>

      <section className="trip-contact-note" aria-labelledby="trip-contact-title">
        <h2 id="trip-contact-title">ทริปที่สอบถามกับแอดมินโดยตรง</h2>
        <p>โป่งลึก บางกลอย · โป่งแง้น · เกาะร้านเป็ดร้านไก่ · ห้วยกุ๊บกั๊บ+แม่กำปอง · เขาอ่างแก้ว · Tam Dao</p>
        <p>ทริปเหล่านี้ติดต่อแอดมินทาง <a href="https://lin.ee/WcSB5VV" target="_blank" rel="noreferrer">LINE @weena2d1n</a> เท่านั้น</p>
      </section>

      <footer>
        <div className="brand footer-brand"><span className="brand-wordmark">Weena</span><span className="brand-divider" /><span className="brand-caption">NATURE · ADVENTURE · MEMORIES</span></div>
        <p>ตัวแทนบริษัท เข้าป่า Two Days One Night Trip</p>
        <span>รหัสเซลล์ TW-706</span>
        <a href="#top">กลับด้านบน ↑</a>
      </footer>

      {selected && (
        <div className="modal-backdrop" onMouseDown={() => setSelected(null)}>
          <section className="modal" role="dialog" aria-modal="true" aria-label={`รายละเอียด ${selected.name}`} onMouseDown={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelected(null)} aria-label="ปิด">×</button>
            <div className={`modal-gallery ${tripMedia[selected.name] ? "has-photos" : ""}`}>
              {(tripMedia[selected.name] || Array.from({ length: 6 }, () => "")).map((src, i) => (
                <div key={`${src}-${i}`} style={src ? { backgroundImage: `url("${src}")` } : undefined}>
                  <span>{i + 1}</span>
                  {!src && <small>รอรูปจาก PDF / Boss</small>}
                </div>
              ))}
            </div>
            <div className="modal-content">
              <p className="eyebrow">{selected.place || countryNames[selected.code]} · {selected.type}</p>
              <h2>{selected.name}</h2>
              {selected.summary && <p className="trip-summary">{selected.summary}</p>}
              <TravelRoundDetails trip={selected} />
              {!!selected.highlights.length && (
                <div className="detail-section">
                  <h3>ไฮไลต์ทริป</h3>
                  <ul>{selected.highlights.map((item, index) => <li key={index}>{item}</li>)}</ul>
                </div>
              )}
              {!!selected.itinerary.length && (
                <div className="detail-section itinerary-section">
                  <h3>โปรแกรมโดยย่อ</h3>
                  <ol>{selected.itinerary.map((item, index) => <li key={index}>{item}</li>)}</ol>
                </div>
              )}
              <div className="include-grid">
                {!!selected.includes.length && (
                  <div className="detail-section">
                    <h3>ราคานี้รวม</h3>
                    <ul className="check-list">{selected.includes.map((item, index) => <li key={index}>{item}</li>)}</ul>
                  </div>
                )}
                {!!selected.excludes.length && (
                  <div className="detail-section">
                    <h3>ราคานี้ไม่รวม</h3>
                    <ul className="cross-list">{selected.excludes.map((item, index) => <li key={index}>{item}</li>)}</ul>
                  </div>
                )}
              </div>
              {selected.conditions?.length ? (
                <div className="detail-section">
                  <h3>เงื่อนไขการเข้าร่วมทริป</h3>
                  <ul>{selected.conditions.map((item) => <li key={item}>{item}</li>)}</ul>
                </div>
              ) : null}
              {selected.payment && (
                <div className="detail-section"><h3>การชำระเงิน</h3><p>{selected.payment}</p></div>
              )}
              <div className="modal-actions">
                {selected.dates && !selected.privateGroupMinimum && <a href={forms[selected.type]} target="_blank" rel="noreferrer">จองทริปนี้ <span>↗</span></a>}
                {selected.link && <a href={selected.link} target="_blank" rel="noreferrer" className="pdf-link">เปิดโปรแกรม PDF <span>↗</span></a>}
                <a href="https://lin.ee/WcSB5VV" target="_blank" rel="noreferrer" className="outline">{selected.programOnLine ? "ขอโปรแกรมทริปทาง LINE @weena2d1n" : selected.privateGroupMinimum ? "สอบถาม Private Group ทาง LINE" : "สอบถามทาง LINE"}</a>
              </div>
              <p className="fine-print">ราคาและรอบเดินทางอาจเปลี่ยนแปลง กรุณาสอบถามและยืนยันกับทีม Weena ก่อนชำระเงิน</p>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
