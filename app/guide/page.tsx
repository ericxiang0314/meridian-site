import type { Metadata } from "next"
import Link from "next/link"
import { Credit } from "@/components/Credit"
import { DeskPreview } from "@/components/DeskPreview"
import { atlasCounts } from "@/lib/atlas"
import { publicPath } from "@/lib/public-path"
import { routeScenes } from "@/lib/routes"

export const metadata: Metadata = { title: "About the desk" }

export default function GuidePage() {
  const scene = routeScenes()[0]
  const counts = atlasCounts()
  return (
    <>
      <section className="product-hero">
        <img
          src={publicPath("/atlas/barcelona-night.jpg")}
          alt="Barcelona airport at night, seen from the air"
          width={2800}
          height={1570}
        />
        <div className="product-copy">
          <h1>The night desk</h1>
          <p className="lede">The live model is the front of the site. This page is the book, the example chart, and the Mac app beside them. The Mac app, version 0.2, is not offered as a download.</p>
          <Credit name="barcelona" />
          <div className="cta-row">
            <Link className="btn solid" href="/">Open the model</Link>
            <Link className="btn" href="/chart">Try the chart</Link>
          </div>
        </div>
        <div className="product-stage">
          <DeskPreview scene={scene} />
        </div>
      </section>
      <section className="band">
        <figure>
          <img src={publicPath("/atlas/haneda-lineup.jpg")} alt="An airliner holding on the runway lights at Haneda" width={2800} height={1849} loading="lazy" />
        </figure>
        <div className="band-copy">
          <h2>The chart</h2>
          <p>Draw the great circle between two airports. The line is the shortest path over the earth, not a filed route, and it is not live traffic.</p>
          <Link className="btn" href="/chart">Open the chart</Link>
        </div>
      </section>
      <section className="band flip">
        <figure>
          <img src={publicPath("/atlas/narita-apron.jpg")} alt="United aircraft on the Narita apron at night" width={2800} height={1866} loading="lazy" />
        </figure>
        <div className="band-copy">
          <h2>The book</h2>
          <p>
            {counts.airports.toLocaleString("en-US")} airports, {counts.airlines.toLocaleString("en-US")} airlines, and {counts.types.toLocaleString("en-US")} airframes.
          </p>
          <Link className="btn" href="/book">Open the book</Link>
        </div>
      </section>
      <section className="get-band">
        <img src={publicPath("/atlas/dulles-dusk.jpg")} alt="Washington Dulles at dusk" width={2800} height={1662} loading="lazy" />
        <div>
          <h2>Version 0.2, on the Mac</h2>
          <p>Keys 1 to 7 move among the map, the airports, the airlines, the sky, the history, the library, and settings.</p>
          <Link className="btn solid" href="/desk">How the desk works</Link>
        </div>
      </section>
    </>
  )
}
