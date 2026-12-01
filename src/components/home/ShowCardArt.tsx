import React from 'react';
import {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Svg,
  Text as SvgText,
} from 'react-native-svg';

import { tokens } from '../../theme/tokens';

interface ShowCardArtProps {
  id: string;
  width: number;
}

const GEL: Record<string, string> = tokens.color.gel;

const SLIDES = [
  {
    label: 'Verse 1',
    lines: ['Amazing Grace, how sweet', 'The sound, that saved a', 'Wretch like me.'],
  },
  {
    label: 'Verse 2',
    lines: ["'Twas grace that taught my", 'Heart to fear, and grace', 'My fears relieved.'],
  },
  {
    label: 'Verse 3',
    lines: ['How precious did that', 'Grace appear, the hour', 'I first believed.'],
  },
  {
    label: 'Verse 4',
    lines: ['Through many dangers,', 'Toils and snares, I', 'Have already come.'],
  },
];

const RemoteArt: React.FC<{ gel: string }> = ({ gel }) => (
  <>
    <Rect x={6} y={11} width={108} height={78} rx={10} fill="#0a0a0c" stroke="#4a4a52" strokeWidth={0.8} />
    <Circle cx={60} cy={13} r={1.1} fill="#0b0a10" />
    <Rect x={10} y={15} width={100} height={70} rx={6} fill="#1d1c28" />

    <SvgText x={14} y={23} fill="#f0f0ff" fontSize={5.2} fontWeight="bold">
      Amazing Grace
    </SvgText>

    {SLIDES.map((slide, index) => {
      const x = index % 2 === 0 ? 14 : 62;
      const y = index < 2 ? 26 : 49;
      const center = x + 22;

      return (
        <G key={slide.label}>
          <Rect
            x={x}
            y={y}
            width={44}
            height={17}
            rx={2}
            fill="#08080c"
            stroke={index === 0 ? gel : 'none'}
            strokeWidth={index === 0 ? 0.8 : 0}
          />
          {slide.lines.map((line, lineIndex) => (
            <SvgText
              key={line}
              x={center}
              y={y + 5.5 + lineIndex * 3.5}
              fill="#f0f0ff"
              fontSize={2.6}
              textAnchor="middle"
            >
              {line}
            </SvgText>
          ))}
          <SvgText
            x={center}
            y={y + 20.3}
            fill="rgba(240,240,255,0.62)"
            fontSize={2.4}
            textAnchor="middle"
          >
            {slide.label}
          </SvgText>
        </G>
      );
    })}

    <Rect x={14} y={73} width={92} height={6} rx={2} fill="#5a1a24" />
    <SvgText
      x={60}
      y={77.2}
      fill="#f0f0ff"
      fontSize={2.8}
      fontWeight="bold"
      textAnchor="middle"
    >
      Clear all
    </SvgText>
    <Rect x={54} y={82} width={12} height={1.5} rx={0.75} fill="rgba(240,240,255,0.4)" />
  </>
);

const StageArt: React.FC<{ gel: string }> = ({ gel }) => (
  <>
    <Rect x={5} y={10} width={110} height={66.3} rx={7} fill="#0a0a0c" stroke="#3a3a42" strokeWidth={0.6} />
    <Rect x={8} y={13} width={104} height={60.3} rx={4} fill="#050208" />

    <SvgText x={11} y={19.5} fill={gel} fontSize={3.6} fontWeight="bold">
      Verse 2
    </SvgText>
    <SvgText x={109} y={19.3} fill="rgba(240,240,255,0.6)" fontSize={3.2} textAnchor="end">
      10:42
    </SvgText>

    <SvgText x={11} y={24.5} fill={gel} fontSize={2.7} fontWeight="bold">
      G C G/B D
    </SvgText>
    <SvgText x={11} y={28.6} fill="#ffffff" fontSize={3.4} fontWeight="bold">
      {"'Twas grace that taught my heart to fear,"}
    </SvgText>

    <SvgText x={11} y={33.5} fill={gel} fontSize={2.7} fontWeight="bold">
      Em D C
    </SvgText>
    <SvgText x={11} y={37.6} fill="#ffffff" fontSize={3.4} fontWeight="bold">
      And grace my fears relieved;
    </SvgText>

    <SvgText x={11} y={42.5} fill={gel} fontSize={2.7} fontWeight="bold">
      G C D
    </SvgText>
    <SvgText x={11} y={46.6} fill="#ffffff" fontSize={3.4} fontWeight="bold">
      How precious did that grace appear
    </SvgText>

    <SvgText x={11} y={51.5} fill={gel} fontSize={2.7} fontWeight="bold">
      G Em C
    </SvgText>
    <SvgText x={11} y={55.6} fill="#ffffff" fontSize={3.4} fontWeight="bold">
      The hour I first believed.
    </SvgText>

    <Line x1={11} y1={59} x2={109} y2={59} stroke="rgba(240,240,255,0.16)" strokeWidth={0.5} />

    <SvgText x={11} y={63.2} fill="rgba(240,240,255,0.6)" fontSize={3} fontWeight="bold">
      Verse 3
    </SvgText>
    {[
      'Through many dangers, toils and snares,',
      'I have already come;',
      "'Tis grace hath brought me safe thus far,",
      'And grace will lead me home.',
    ].map((line, index) => (
      <SvgText
        key={line}
        x={11}
        y={65.5 + index * 2.1}
        fill="rgba(240,240,255,0.36)"
        fontSize={2.2}
      >
        {line}
      </SvgText>
    ))}

    <Rect x={56} y={76.3} width={8} height={6} fill="#2b2b32" />
    <Rect x={44} y={82.3} width={32} height={4} rx={2} fill="#2b2b32" />
  </>
);

const ControlArt: React.FC<{ gel: string }> = ({ gel }) => (
  <>
    <Circle cx={60} cy={50} r={48} fill="#0b0a10" />
    <Rect x={59} y={6} width={2} height={88} fill="#1d1c28" />
    <Circle cx={60} cy={50} r={18} fill="#1d1c28" />
    <Circle cx={60} cy={50} r={14.5} fill="#0b0a10" />

    <Path
      d="M55 45 L65 55 M65 45 L55 55"
      stroke="#ffffff"
      strokeWidth={3.5}
      strokeLinecap="round"
      fill="none"
    />

    <Path
      d="M35 41 L26 50 L35 59"
      stroke={gel}
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <Path
      d="M85 41 L94 50 L85 59"
      stroke={gel}
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </>
);

const OutputArt: React.FC = () => (
  <>
    <Defs>
      <ClipPath id="outputScreen">
        <Rect x={8} y={13} width={104} height={60.3} rx={4} />
      </ClipPath>
      <RadialGradient id="outputViolet" cx={30} cy={12} r={46} gradientUnits="userSpaceOnUse">
        <Stop offset={0} stopColor="#7a45ff" stopOpacity={0.95} />
        <Stop offset={1} stopColor="#7a45ff" stopOpacity={0} />
      </RadialGradient>
      <RadialGradient id="outputPink" cx={100} cy={14} r={44} gradientUnits="userSpaceOnUse">
        <Stop offset={0} stopColor="#ff4fa3" stopOpacity={0.9} />
        <Stop offset={1} stopColor="#ff4fa3" stopOpacity={0} />
      </RadialGradient>
      <RadialGradient id="outputBlue" cx={62} cy={82} r={50} gradientUnits="userSpaceOnUse">
        <Stop offset={0} stopColor="#1aa7ff" stopOpacity={0.9} />
        <Stop offset={1} stopColor="#1aa7ff" stopOpacity={0} />
      </RadialGradient>
    </Defs>

    <Rect x={5} y={10} width={110} height={66.3} rx={7} fill="#0a0a0c" stroke="#3a3a42" strokeWidth={0.6} />

    <G clipPath="url(#outputScreen)">
      <Rect x={8} y={13} width={104} height={60.3} fill="#0b0f2e" />
      <Circle cx={30} cy={12} r={46} fill="url(#outputViolet)" />
      <Circle cx={100} cy={14} r={44} fill="url(#outputPink)" />
      <Circle cx={62} cy={82} r={50} fill="url(#outputBlue)" />
      <Rect x={8} y={13} width={104} height={60.3} fill="#05020d" opacity={0.3} />
    </G>

    <SvgText
      x={60}
      y={41}
      fill="#ffffff"
      fontSize={6}
      fontWeight="bold"
      textAnchor="middle"
    >
      Amazing grace,
    </SvgText>
    <SvgText
      x={60}
      y={48}
      fill="#ffffff"
      fontSize={6}
      fontWeight="bold"
      textAnchor="middle"
    >
      How sweet the sound
    </SvgText>

    <Rect x={56} y={76.3} width={8} height={5} fill="#2b2b32" />
    <Rect x={44} y={81.3} width={32} height={4} rx={2} fill="#2b2b32" />
  </>
);

const ApiArt: React.FC<{ gel: string }> = ({ gel }) => (
  <>
    <Rect x={4} y={14} width={112} height={72} rx={12} fill="#0a0a0c" stroke="#3a3a42" strokeWidth={0.8} />
    <Rect x={4} y={14} width={112} height={14} rx={12} fill="#16161b" />
    <Rect x={4} y={22} width={112} height={6} fill="#16161b" />
    <Circle cx={15} cy={21} r={2.2} fill="#3a3a42" />
    <Circle cx={23} cy={21} r={2.2} fill="#3a3a42" />
    <Circle cx={31} cy={21} r={2.2} fill="#3a3a42" />
    <Path d="M16 40 L26 47 L16 54" stroke={gel} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Rect x={32} y={52} width={16} height={4} rx={2} fill="#ffffff" />
    <Rect x={16} y={66} width={46} height={4} rx={2} fill="rgba(240,240,255,0.28)" />
    <Rect x={16} y={74} width={30} height={4} rx={2} fill="rgba(240,240,255,0.16)" />
    <Rect x={72} y={38} width={34} height={8} rx={4} fill="#1d1c28" />
    <Circle cx={96} cy={42} r={6} fill={gel} />
    <Rect x={72} y={54} width={34} height={8} rx={4} fill="#1d1c28" />
    <Circle cx={80} cy={58} r={6} fill="#ffffff" />
    <Rect x={72} y={70} width={34} height={8} rx={4} fill="#1d1c28" />
    <Circle cx={88} cy={74} r={6} fill={gel} />
  </>
);

/** Flat illustration for an interface card, drawn in a 120x100 box. */
const ShowCardArt: React.FC<ShowCardArtProps> = ({ id, width }) => {
  const gel = GEL[id] ?? tokens.color.accent;
  const height = (width * 100) / 120;

  let art: React.ReactNode = null;
  if (id === 'remote') art = <RemoteArt gel={gel} />;
  else if (id === 'stage') art = <StageArt gel={gel} />;
  else if (id === 'control') art = <ControlArt gel={gel} />;
  else if (id === 'output') art = <OutputArt />;
  else if (id === 'api') art = <ApiArt gel={gel} />;

  return (
    <Svg width={width} height={height} viewBox="0 0 120 100">
      {art}
    </Svg>
  );
};

export default ShowCardArt;
