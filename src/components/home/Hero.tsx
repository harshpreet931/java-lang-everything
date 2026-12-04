"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { flat } from "@/content/curriculum";
import { readLast } from "@/lib/progress";
import { QuietObject } from "@/components/site/QuietObject";
import q from "@/components/site/quiet.module.css";
import s from "./home.module.css";

/**
 * the title page: a flat book-colour field and one small object turning on it. a fat jar holding a jar
 * holding a jar, down to one amber dot: Object. the title is split around it in small spaced mono.
 */
export function Hero() {
  const [last, setLast] = useState<(typeof flat)[number] | null>(null);
  useEffect(() => {
    const href = readLast();
    setLast(flat.find((c) => c.href === href) ?? null);
  }, []);

  return (
    <section id="home-hero" className={`${q.field} ${s.hero}`} aria-labelledby="home-title">
      <h1 id="home-title" className="sr-only">
        java, all the way down
      </h1>
      <div className={s.stage}>
        <div className={q.line} aria-hidden>
          <span className={`${q.word} ${q.l}`}>java</span>
          <QuietObject
            variant="hero"
            className={`${q.obj} ${s.obj}`}
            label="a glass jar labelled fat.jar, holding a smaller jar, holding a smaller jar, down to one amber dot: Object"
          />
          <span className={`${q.word} ${q.r}`}>all the way down</span>
        </div>
      </div>
      <div className={s.foot}>
        <div>
          <p className={s.lede}>
            a free book that draws java instead of describing it, from <code>int x = 5</code> to the garbage collector.
          </p>
          {last && (
            <p className={s.cont}>
              <Link href={last.href}>continue: {last.title}</Link>
            </p>
          )}
        </div>
        <div className={s.acts}>
          <Link href="/learn/start/what-is-java" className={`${s.btn} ${s.solid}`}>
            start at the top
          </Link>
          <Link href="/learn" className={s.btn}>
            open the contents
          </Link>
        </div>
      </div>
    </section>
  );
}
