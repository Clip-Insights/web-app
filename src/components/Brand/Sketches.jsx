export function Underline(props) {
  return (
    <svg aria-hidden="true" viewBox="0 0 403 24" preserveAspectRatio="none" fill="currentColor" {...props}>
      <path d="M3 18C66 4 164-.7 236 1c61 .5 109 5 159 14 8 2 9 5 2 5-70-8-124-12-192-11C116 10 60 16 5 23c-6 .6-6-3-2-5Z" />
      <path d="M58 21C166 7 278 5 359 17c5 1 5 3-1 3-100-9-192-6-298 3Z" />
    </svg>
  );
}

export function Plane(props) {
  return (
    <svg
      aria-hidden="true"
      data-sketch
      {...props}
      viewBox="0 0 237 193"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        className="plane-trail dark:stroke-muted-foreground"
        d="M4 182c44 4 101-19 113-56 9-29-13-43-30-29-27 23 11 72 71-12"
        stroke="#303545"
        strokeWidth="2.45"
        strokeDasharray="6 8"
      />
      <g className="paper-plane" transform="rotate(-9 180 50)" stroke="#18244c" strokeWidth="3.3">
        <path d="M120 31 229 12l-39 92-24-34-13 13-2-32Z" fill="#adcbff" />
        <path d="m151 51 2 32 16-18 59-53Z" fill="#6695fa" />
        <path d="m120 31 109-19-78 39Z" fill="#e2edff" />
        <path d="m153 83 11-26 65-45-39 92-26-47" fill="#adcbff" />
        <path d="m126 31 71-11m-28 39 45-34" stroke="#f8faff" strokeWidth="2.3" />
      </g>
    </svg>
  );
}

export function Bulb(props) {
  return (
    <svg
      aria-hidden="true"
      data-sketch
      {...props}
      viewBox="0 0 148 157"
      fill="none"
      stroke="#252432"
      strokeWidth="3.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g transform="rotate(15 74 78)">
        <path
          className="bulb-rays dark:stroke-muted-foreground"
          d="M75 5v13m44 2-9 11m31 23-13 4m10 39-12-6M30 20l10 12M7 56l14 4M11 98l13-6"
        />
        <path d="M60 118c-.6-23-25-23-25-53C35 43 52 28 74 28c23 0 40 16 40 38 0 29-23 30-25 51Z" fill="#ffdb55" />
        <path d="M44 67c0-16 10-27 21-29" stroke="#fff5b2" strokeWidth="6" />
        <path d="M103 74Q99 85 91 91" stroke="#ffb629" strokeWidth="5" />
        <path d="M70 117c0-19-19-47-8-49 6-2 10 12 12 12s5-16 12-13c9 4-6 28-8 50" strokeWidth="3" />
        <path d="M65 136c2 15 19 15 21-1" fill="#363648" />
        <path d="M61 116q-6 3-1 8-5 5 1 8-2 7 5 7l19-2q8-2 4-8 5-4 0-8c4-5 0-8-3-8Z" fill="#e0e6ff" />
        <path d="m60 124 26-4m-25 12 27-4" strokeWidth="3" />
      </g>
    </svg>
  );
}

export function Stars(props) {
  return (
    <svg
      aria-hidden="true"
      data-sketch
      {...props}
      viewBox="0 0 80 76"
      fill="#ffda55"
      stroke="#292938"
      strokeWidth="3"
      strokeLinejoin="round"
    >
      <path d="M26 15c2 19 5 23 22 26-17 2-20 6-22 26-3-20-6-23-23-26 17-3 20-7 23-26Z" />
      <path d="M58 3q1 14 14 16-13 2-14 16-3-14-14-16Q56 17 58 3Z" fill="white" />
    </svg>
  );
}
