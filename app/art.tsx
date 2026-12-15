import { Activity } from "lucide-react";
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className={"brand " + (light ? "light" : "")}>
      <span className="symbol">
        <Activity size={24} strokeWidth={2.6} />
      </span>
      ShifaCare
    </div>
  );
}
export function Landscape() {
  return (
    <svg
      aria-hidden="true"
      className="landscape"
      viewBox="0 0 800 410"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <g id="tower">
          <path fill="#fcfae8" d="M-8 0l6-201h4L8 0" />
          <path d="M0-201h2L8 0H0" fill="#9ecbc2" />
          <path d="M-3-201l3-34 3 34" fill="#f5d590" />
          <path fill="#609c98" d="M-6-165H6v4H-6zM-7-119H7v4H-7z" />
          <path d="M-7-166H7M-8-120H8" stroke="#f7f7dc" strokeWidth="3" />
        </g>
        <g id="tree">
          <path d="M-2 0h4l-1-74h-2" fill="#083e42" />
          <path
            fill="currentColor"
            d="M0-100C-9-85-22-28-12-18Q0-7 12-18C22-28 9-85 0-100"
          />
        </g>
      </defs>
      <circle cx="572" cy="148" r="113" fill="#fae49d" opacity=".07" />
      <circle cx="572" cy="148" r="85" fill="#fae49d" opacity=".12" />
      <circle cx="572" cy="148" r="64" fill="#ffdda0" />
      <g fill="#bae1d8" opacity=".36">
        <path d="M37 100h231c-19-12-38-6-54-11-34-29-54-28-81-6-35-7-49 12-96 17M486 50h224c-24-8-45-6-57-12-14-9-26-10-39-8-19-25-52-22-69 7-23 1-40 4-59 13M602 144h194c-23-16-52-7-70-21-16-13-44-9-57 7-18-6-46 5-67 14" />
      </g>
      <g stroke="#d1eee1" strokeWidth="3.3" strokeLinecap="round">
        <path d="M240 47q14 0 20 10 2-11 17-15M193 66q10 0 16 7 3-9 12-10M720 87q12 0 16 8 5-9 16-10M298 75q9-2 14 5 2-6 10-8" />
      </g>
      <path
        fill="#529e95"
        d="M0 153l76 28 44-10 60 16 61-6 68 28 84 6 66-29 73-20 23-13 88 22 84-47 73-11v293H0"
      />
      <path
        fill="#31857e"
        d="M0 126l53 14 78 54 66 6 42 18 128 22 69-4 86-40 41 5 40-19 40 7 75-31 82-15v267H0"
      />
      <path
        fill="#166e69"
        d="M0 185l70 14 29 21 53-4 98 38 89-5 65 22 119-22 81-43 48-5 69-25 79 9v225H0"
      />
      <g fill="#76b3a7" opacity=".68">
        {Array.from({ length: 40 }, (_, k) => (
          <rect
            x={k * 21}
            y={246 + Math.sin(k * 13) * 16 + (k % 4) * 7}
            width={12 + (k % 4) * 4}
            height="85"
            key={k}
          />
        ))}
      </g>
      <path
        fill="#135d5a"
        d="M0 286q64-42 140-13t143 6l201 9q141-40 183-18t133-30v170H0"
      />
      <g transform="translate(402 304)">
        <use href="#tower" transform="translate(-125 -3) scale(.89)" />
        <use href="#tower" transform="translate(125 -3) scale(.89)" />
        <path d="M-190-34L0-143l190 109z" fill="#fff5d7" />
        <path d="M0-143L-92-34H92z" fill="#f5f6e3" />
        <path d="M0-143L92-34h98z" fill="#9acbc4" />
        <path d="M0-143L-92-34H92z" fill="#4a918b" />
        <path d="M0-143L-92-34h14L0-128 78-34h14z" fill="#fff9e4" />
        <path d="M0-143v-21M-1-130v93" stroke="#f2f1cd" strokeWidth="3" />
        <path d="M5-167a7 7 0 1 1-9-8q-2 10 9 8" fill="#ffe0a5" />
        {Array.from({ length: 17 }, (_, k) => (
          <path
            key={k}
            stroke="#a5d1cb"
            strokeWidth="2"
            d={"M" + (k - 8) * 8 + " -36v-" + (94 - Math.abs(k - 8) * 10)}
          />
        ))}
        <path fill="#e0ebd7" d="M-184-35h368V0h-368z" />
        {Array.from({ length: 28 }, (_, k) => (
          <path
            fill="#3c8582"
            key={k}
            d={"M" + (k * 13 - 179) + " -4v-20q4-9 8 0v20z"}
          />
        ))}
        <path d="M-203-38h406M-207-2h414" stroke="#fff7de" strokeWidth="7" />
        <use href="#tower" x="-187" />
        <use href="#tower" x="187" />
      </g>
      <path fill="#428e80" d="M0 329l199-20h412l189 20v81H0" />
      <path fill="#80baaa" d="M298 410l76-98h54l75 98" />
      <path
        d="M326 388h147M337 370h124M347 355h103M354 343h89M362 332h77M369 322h64"
        stroke="#b6d8bc"
        strokeWidth="5"
      />
      {[0, 1].map((side) => (
        <g key={side} transform={side ? "translate(800) scale(-1 1)" : ""}>
          {[0, 1, 2, 3, 4, 5, 6].map((k) => (
            <use
              key={k}
              href="#tree"
              color={k % 2 ? "#104e4b" : "#0e6058"}
              transform={
                "translate(" +
                (70 + k * 44) +
                " " +
                (337 - 3 * k) +
                ") scale(" +
                (1.7 - 0.2 * k) +
                ")"
              }
            />
          ))}
          <path
            d="M0 272Q30 248 56 291q32-6 52 29 21-32 46 9 30-27 64 1 45-15 123 6L286 410H0"
            fill="#084d4c"
          />
          <path
            d="M0 310q48-34 93 38 22-20 45 7 33-24 86 8 19-13 93 6l-30 41H0"
            fill="#063c40"
          />
          <g stroke="#539888" strokeWidth="3">
            {[0, 1, 2, 3, 4, 5, 6].map((k) => (
              <path
                key={k}
                d={
                  "M" +
                  k * 44 +
                  " " +
                  (345 + k * 9) +
                  "q18-23 27 0m-15 0q-4-33-24-31m23 24q2-36 21-40"
                }
              />
            ))}
          </g>
        </g>
      ))}
    </svg>
  );
}
export function Portrait({ id }: { id: string }) {
  const male = id === "kashif",
    scarf = id === "amna";
  return (
    <svg className="portrait" viewBox="0 0 64 64" aria-hidden="true">
      <circle
        cx="32"
        cy="32"
        r="32"
        fill={male ? "#e6edf9" : scarf ? "#fae8d8" : "#d6f2eb"}
      />
      <path
        fill="#263d44"
        d={
          male
            ? "M18 23Q14 7 32 7q16-2 14 16v10H18"
            : "M12 52L15 24Q16 6 32 6t18 20l3 26"
        }
      />
      <path fill="#fff" d="M5 64q2-19 20-20h14q17 1 20 20" />
      <path fill="#197871" d="M21 46l11 18 11-18" />
      <path fill="#c7815b" d="M25 37h14v9l-7 8-7-8" />
      <rect x="19" y="12" width="26" height="31" rx="13" fill="#edae80" />
      <path fill="#243d43" d="M17 23C16 3 46 2 47 23q-9-2-13-9-9 8-17 9" />
      <g fill="#253c41">
        <circle cx="26" cy="27" r="1.4" />
        <circle cx="38" cy="27" r="1.4" />
      </g>
      {male && <path fill="#243d43" d="M19 29q12 18 26 0-2 15-13 15T19 29" />}
      <path
        d="M28 35q4 3 8 0"
        stroke={male ? "white" : "#8a4333"}
        strokeWidth="1.6"
        fill="none"
      />
      {scarf && (
        <path
          fill="#906353"
          fillRule="evenodd"
          d="M11 49L15 20Q18 5 32 5t17 15l4 29-20 12zM32 13q-4 7-13 10v7q1 10 13 14 12-4 13-14v-7q-9-1-13-10"
        />
      )}
      <path
        d="M20 46q-7 1-5 10m29-10q6 2 5 10"
        stroke="#456c77"
        strokeWidth="2"
        fill="none"
      />
      <circle cx="49" cy="57" r="3" fill="#456c77" />
    </svg>
  );
}
