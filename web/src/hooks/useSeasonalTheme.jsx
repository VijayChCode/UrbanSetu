import React, { useMemo } from 'react';

const IndiaFlagIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600" className="inline-block align-middle" style={{ width: '1.2em', height: '0.8em' }}>
        <path fill="#FF9933" d="M0 0h900v200H0z" />
        <path fill="#FFF" d="M0 200h900v200H0z" />
        <path fill="#138808" d="M0 400h900v200H0z" />
        <g transform="translate(450 300)">
            <circle r="92.5" fill="none" stroke="#000080" strokeWidth="15" />
            <circle r="16" fill="#000080" />
            <g id="d">
                <g id="c">
                    <g id="b">
                        <g id="a" fill="#000080">
                            <path d="M0-92.5L5.5-8.5l-11 0z" />
                        </g>
                        <use href="#a" transform="rotate(15)" />
                    </g>
                    <use href="#b" transform="rotate(30)" />
                </g>
                <use href="#c" transform="rotate(60)" />
            </g>
            <use href="#d" transform="rotate(120)" />
            <use href="#d" transform="rotate(240)" />
        </g>
    </svg>
);

export function* getActiveThemes() {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth(); // 0-11
    const day = today.getDate();

    // Helper: Check date range within current month
    const isRange = (startDay, endDay, targetMonth) => {
        return month === targetMonth && day >= startDay && day <= endDay;
    };

    // Helper: Check date range across months
    const isDateBetween = (startMonth, startDay, endMonth, endDay) => {
        if (startMonth === endMonth) {
            return month === startMonth && day >= startDay && day <= endDay;
        }
        if (month === startMonth) return day >= startDay;
        if (month === endMonth) return day <= endDay;
        if (month > startMonth && month < endMonth) return true;
        return false;
    };

    // --- 1. Fixed Date Festivals (World & National) ---

    // New Year (Dec 30 - Jan 5)
    if (isDateBetween(11, 30, 0, 5)) {
        const displayYear = month === 11 ? year + 1 : year;
        yield {
            id: 'newyear',
            name: 'New Year',
            icon: '🎉',
            secondaryIcon: '🎆',
            greeting: `Happy New Year ${displayYear}!`,
            effect: 'confetti',
            textGradient: 'bg-gradient-to-r from-yellow-400 via-pink-500 to-purple-600',
            logoDecoration: 'party-hat'
        };
    }

    // National Youth Day (Jan 12)
    if (month === 0 && day === 12) {
        yield {
            id: 'youthday',
            name: 'National Youth Day',
            icon: '💪',
            secondaryIcon: '✨',
            greeting: 'Arise, Awake, and Stop Not!',
            effect: 'sparkle',
            textGradient: 'bg-gradient-to-r from-orange-500 via-yellow-500 to-red-500',
            logoDecoration: 'torch'
        };
    }

    // Army Day (Jan 15)
    if (month === 0 && day === 15) {
        yield {
            id: 'armyday',
            name: 'Indian Army Day',
            icon: '🫡',
            secondaryIcon: IndiaFlagIcon,
            greeting: 'Saluting our Heroes!',
            effect: 'tricolor',
            textGradient: 'bg-gradient-to-r from-orange-600 via-white to-green-700',
            logoDecoration: 'flag'
        };
    }

    // Republic Day India (Jan 24-26)
    if (month === 0 && day >= 24 && day <= 26) {
        yield {
            id: 'republic',
            name: 'Republic Day',
            icon: IndiaFlagIcon,
            secondaryIcon: '🫡',
            greeting: 'Happy Republic Day!',
            effect: 'tricolor',
            textGradient: 'bg-gradient-to-r from-orange-500 via-white to-green-600',
            logoDecoration: 'flag'
        };
    }

    // National Science Day (Feb 28)
    if (month === 1 && day === 28) {
        yield {
            id: 'scienceday',
            name: 'National Science Day',
            icon: '🔬',
            secondaryIcon: '⚛️',
            greeting: 'Celebrating Science & Innovation!',
            effect: 'sparkle',
            textGradient: 'bg-gradient-to-r from-blue-600 via-cyan-500 to-blue-800',
            logoDecoration: 'atom'
        };
    }

    // Valentine's Week (Feb 10 - 14)
    if (month === 1 && day >= 10 && day <= 14) {
        yield {
            id: 'valentine',
            name: 'Valentine\'s Day',
            icon: '❤️',
            secondaryIcon: '💘',
            greeting: 'Happy Valentine\'s Day!',
            effect: 'hearts',
            textGradient: 'bg-gradient-to-r from-red-500 via-pink-500 to-rose-500',
            logoDecoration: 'heart'
        };
    }

    // International Women's Day (Mar 8)
    if (month === 2 && day === 8) {
        yield {
            id: 'womensday',
            name: 'Women\'s Day',
            icon: '👩',
            secondaryIcon: '💐',
            greeting: 'Happy Women\'s Day!',
            effect: 'flower',
            textGradient: 'bg-gradient-to-r from-pink-500 via-rose-500 to-purple-600',
            logoDecoration: 'venus'
        };
    }

    // St. Patrick's Day (Mar 17)
    if (month === 2 && day === 17) {
        yield {
            id: 'stpatrick',
            name: 'St. Patrick\'s Day',
            icon: '☘️',
            secondaryIcon: '🍺',
            greeting: 'Happy St. Patrick\'s Day!',
            effect: 'leaf',
            textGradient: 'bg-gradient-to-r from-green-400 via-green-600 to-emerald-700',
            logoDecoration: 'clover'
        };
    }

    // World Health Day (Apr 7)
    if (month === 3 && day === 7) {
        yield {
            id: 'healthday',
            name: 'World Health Day',
            icon: '⚕️',
            secondaryIcon: '🍎',
            greeting: 'Health is Wealth!',
            effect: 'hearts',
            textGradient: 'bg-gradient-to-r from-green-500 via-teal-500 to-blue-500',
            logoDecoration: 'caduceus'
        };
    }

    // Earth Day (Apr 22)
    if (month === 3 && day === 22) {
        yield {
            id: 'earthday',
            name: 'Earth Day',
            icon: '🌍',
            secondaryIcon: '🌱',
            greeting: 'Happy Earth Day!',
            effect: 'leaf',
            textGradient: 'bg-gradient-to-r from-blue-400 via-green-500 to-teal-600',
            logoDecoration: 'leaf'
        };
    }

    // International Workers' Day (May 1)
    if (month === 4 && day === 1) {
        yield {
            id: 'mayday',
            name: 'Workers\' Day',
            icon: '🛠️',
            secondaryIcon: '👷',
            greeting: 'Honoring Hard Work!',
            effect: 'confetti',
            textGradient: 'bg-gradient-to-r from-red-600 via-orange-600 to-red-800',
            logoDecoration: 'hammer'
        };
    }

    // World Environment Day (Jun 5)
    if (month === 5 && day === 5) {
        yield {
            id: 'environmentday',
            name: 'World Environment Day',
            icon: '🌿',
            secondaryIcon: '♻️',
            greeting: 'Protect Our Planet!',
            effect: 'leaf',
            textGradient: 'bg-gradient-to-r from-green-400 via-emerald-500 to-green-700',
            logoDecoration: 'leaf'
        };
    }

    // International Yoga Day (Jun 21)
    if (month === 5 && day === 21) {
        yield {
            id: 'yogaday',
            name: 'International Yoga Day',
            icon: '🧘',
            secondaryIcon: '🕉️',
            greeting: 'Yoga for Harmony & Peace!',
            effect: 'flower',
            textGradient: 'bg-gradient-to-r from-orange-400 via-yellow-400 to-green-500',
            logoDecoration: 'lotus'
        };
    }

    // Independence Day India (Aug 15)
    if (month === 7 && day === 15) {
        yield {
            id: 'independence',
            name: 'Independence Day',
            icon: IndiaFlagIcon,
            secondaryIcon: '🎆',
            greeting: 'Happy Independence Day!',
            effect: 'tricolor',
            textGradient: 'bg-gradient-to-r from-orange-500 via-white to-green-600',
            logoDecoration: 'flag'
        };
    }

    // Teacher's Day (Sep 5)
    if (month === 8 && day === 5) {
        yield {
            id: 'teachersday',
            name: 'Teacher\'s Day',
            icon: '👩‍🏫',
            secondaryIcon: '📚',
            greeting: 'Thank You Teachers!',
            effect: 'flower',
            textGradient: 'bg-gradient-to-r from-purple-600 via-pink-600 to-red-600',
            logoDecoration: 'book'
        };
    }

    // Engineer's Day India (Sep 15)
    if (month === 8 && day === 15) {
        yield {
            id: 'engineersday',
            name: 'Engineer\'s Day',
            icon: '⚙️',
            secondaryIcon: '📐',
            greeting: 'Happy Engineer\'s Day!',
            effect: 'sparkle',
            textGradient: 'bg-gradient-to-r from-gray-600 via-blue-600 to-gray-800',
            logoDecoration: 'gear'
        };
    }

    // World Habitat Day & Architecture Day (1st Monday of Oct - approx Oct 1-7)
    if (month === 9 && day >= 1 && day <= 7) {
        const isMonday = new Date(year, 9, day).getDay() === 1;
        if (isMonday || day === 4) {
            yield {
                id: 'architecture',
                name: 'Architecture Week',
                icon: '🏛️',
                secondaryIcon: '🏗️',
                greeting: 'Building the Future!',
                effect: 'leaf',
                textGradient: 'bg-gradient-to-r from-slate-500 via-stone-500 to-zinc-600',
                logoDecoration: 'building'
            };
        }
    }

    // Gandhi Jayanti (Oct 2)
    if (month === 9 && day === 2) {
        yield {
            id: 'gandhijayanti',
            name: 'Gandhi Jayanti',
            icon: '👓',
            secondaryIcon: '🕊️',
            greeting: 'Remembering Bapu',
            effect: 'tricolor',
            textGradient: 'bg-gradient-to-r from-orange-300 via-white to-green-300',
            logoDecoration: 'glasses'
        };
    }

    // World Space Week (Oct 4-10)
    if (month === 9 && day >= 4 && day <= 10) {
        yield {
            id: 'spaceweek',
            name: 'World Space Week',
            icon: '🚀',
            secondaryIcon: '🌌',
            greeting: 'Exploring the Universe!',
            effect: 'sparkle',
            textGradient: 'bg-gradient-to-r from-indigo-900 via-purple-800 to-black',
            logoDecoration: 'rocket'
        };
    }

    // Halloween (Oct 31)
    if (month === 9 && day === 31) {
        yield {
            id: 'halloween',
            name: 'Halloween',
            icon: '🎃',
            secondaryIcon: '👻',
            greeting: 'Happy Halloween!',
            effect: 'moon',
            textGradient: 'bg-gradient-to-r from-orange-500 via-purple-600 to-black',
            logoDecoration: 'pumpkin'
        };
    }

    // Children's Day (Nov 14)
    if (month === 10 && day === 14) {
        yield {
            id: 'childrensday',
            name: 'Children\'s Day',
            icon: '👶',
            secondaryIcon: '🎈',
            greeting: 'Happy Children\'s Day!',
            effect: 'confetti',
            textGradient: 'bg-gradient-to-r from-yellow-400 via-pink-400 to-blue-400',
            logoDecoration: 'balloon'
        };
    }

    // Thanksgiving USA (4th Thursday of November)
    const nov1Day = new Date(Date.UTC(year, 10, 1)).getUTCDay();
    const thanksgivingDay = 1 + ((4 - nov1Day + 7) % 7) + 21;
    if (month === 10 && day === thanksgivingDay) {
        yield {
            id: 'thanksgiving',
            name: 'Thanksgiving',
            icon: '🦃',
            secondaryIcon: '🍂',
            greeting: 'Happy Thanksgiving!',
            effect: 'leaf',
            textGradient: 'bg-gradient-to-r from-orange-700 via-yellow-600 to-red-700',
            logoDecoration: 'turkey'
        };
    }

    // Christmas (Dec 20-29)
    if (month === 11 && day >= 20 && day <= 29) {
        yield {
            id: 'christmas',
            name: 'Christmas',
            icon: '🎅',
            secondaryIcon: '🎄',
            greeting: 'Merry Christmas!',
            effect: 'snow',
            textGradient: 'bg-gradient-to-r from-red-500 via-green-600 to-red-600',
            logoDecoration: 'santa-hat'
        };
    }

    // Pongal / Sankranti (Jan 13-17)
    if (month === 0 && day >= 13 && day <= 17) {
        yield {
            id: 'sankranti',
            name: 'Sankranti',
            icon: '🪁',
            secondaryIcon: '🌾',
            greeting: 'Happy Makar Sankranti / Pongal!',
            effect: 'kite',
            textGradient: 'bg-gradient-to-r from-yellow-500 via-orange-500 to-green-600',
            logoDecoration: 'kite'
        };
    }


    // --- 2. Variable Date Festivals (Hardcoded for 2025 & 2026) ---
    // Note: Month is 0-indexed (Jan=0, Feb=1, etc.)

    const festivals = [
        // 2025
        { id: 'cny', year: 2025, month: 0, day: 29, window: 3, name: 'Chinese New Year', icon: '🐉', sec: '🧧', greet: 'Gong Xi Fa Cai!', effect: 'confetti', grad: 'bg-gradient-to-r from-red-600 via-yellow-500 to-red-600', deco: 'dragon' },
        { id: 'shivaratri', year: 2025, month: 1, day: 26, window: 1, name: 'Maha Shivaratri', icon: '🕉️', sec: '🔱', greet: 'Har Har Mahadev!', effect: 'shivaratri', grad: 'bg-gradient-to-r from-blue-700 via-purple-600 to-gray-800', deco: 'trident' },
        { id: 'holi', year: 2025, month: 2, day: 14, window: 1, name: 'Holi', icon: '🎨', sec: '🌈', greet: 'Happy Holi!', effect: 'holi', grad: 'bg-gradient-to-r from-pink-500 via-purple-500 to-yellow-500', deco: 'colors' },
        { id: 'ugadi', year: 2025, month: 2, day: 30, window: 1, name: 'Ugadi', icon: '🥭', sec: '🌿', greet: 'Happy Ugadi!', effect: 'ugadi', grad: 'bg-gradient-to-r from-green-500 via-yellow-400 to-green-600', deco: 'mango' },
        { id: 'eidfitr', year: 2025, month: 2, day: 31, window: 2, name: 'Eid al-Fitr', icon: '🌙', sec: '🤲', greet: 'Eid Mubarak!', effect: 'eid', grad: 'bg-gradient-to-r from-green-600 via-emerald-400 to-teal-600', deco: 'moon' },
        { id: 'ramnavami', year: 2025, month: 3, day: 6, window: 1, name: 'Sri Rama Navami', icon: '🏹', sec: '🚩', greet: 'Jai Shri Ram!', effect: 'ramnavami', grad: 'bg-gradient-to-r from-orange-500 via-yellow-500 to-red-500', deco: 'bow' },
        { id: 'hanuman', year: 2025, month: 3, day: 12, window: 1, name: 'Hanuman Jayanti', icon: '🙏', sec: '💪', greet: 'Jai Bajrangbali!', effect: 'hanuman', grad: 'bg-gradient-to-r from-orange-600 via-red-500 to-yellow-500', deco: 'mace' },
        { id: 'goodfriday', year: 2025, month: 3, day: 18, window: 0, name: 'Good Friday', icon: '✝️', sec: '🕯️', greet: 'Blessed Good Friday', effect: 'candle', grad: 'bg-gradient-to-r from-gray-500 via-gray-400 to-gray-600', deco: 'cross' },
        { id: 'easter', year: 2025, month: 3, day: 20, window: 1, name: 'Easter', icon: '🥚', sec: '🐰', greet: 'Happy Easter!', effect: 'sparkle', grad: 'bg-gradient-to-r from-yellow-300 via-pink-300 to-purple-300', deco: 'egg' },
        { id: 'eidadha', year: 2025, month: 5, day: 7, window: 2, name: 'Eid al-Adha', icon: '🕌', sec: '🐑', greet: 'Eid Mubarak!', effect: 'lantern', grad: 'bg-gradient-to-r from-green-700 via-emerald-600 to-teal-700', deco: 'lantern' },
        { id: 'rathyatra', year: 2025, month: 5, day: 27, window: 1, name: 'Rath Yatra', icon: '🎡', sec: '🚩', greet: 'Jai Jagannath!', effect: 'flower', grad: 'bg-gradient-to-r from-yellow-500 via-red-500 to-black', deco: 'chariot' },
        { id: 'muharram', year: 2025, month: 6, day: 26, window: 1, name: 'Islamic New Year', icon: '☪️', sec: '📅', greet: 'Blessed Muharram', effect: 'moon', grad: 'bg-gradient-to-r from-green-800 via-gray-700 to-black', deco: 'moon' },
        { id: 'rakhi', year: 2025, month: 7, day: 9, window: 1, name: 'Raksha Bandhan', icon: '🧵', sec: '✨', greet: 'Happy Raksha Bandhan!', effect: 'rakhi', grad: 'bg-gradient-to-r from-orange-400 via-pink-400 to-red-500', deco: 'rakhi' },
        { id: 'janmashtami', year: 2025, month: 7, day: 16, window: 1, name: 'Janmashtami', icon: '🪈', sec: '🦚', greet: 'Happy Janmashtami!', effect: 'peacock', grad: 'bg-gradient-to-r from-blue-500 via-yellow-400 to-green-500', deco: 'flute' },
        { id: 'ganesh', year: 2025, month: 7, day: 27, window: 5, name: 'Ganesh Chaturthi', icon: '🐘', sec: '🕉️', greet: 'Happy Ganesh Chaturthi!', effect: 'flower', grad: 'bg-gradient-to-r from-orange-400 via-red-500 to-yellow-500', deco: 'modak' },
        { id: 'milad', year: 2025, month: 8, day: 5, window: 1, name: 'Milad un-Nabi', icon: '🕌', sec: '💚', greet: 'Eid Milad un-Nabi Mubarak!', effect: 'lantern', grad: 'bg-gradient-to-r from-green-500 via-emerald-500 to-green-700', deco: 'lantern' },
        { id: 'onam', year: 2025, month: 8, day: 5, window: 2, name: 'Onam', icon: '⛵', sec: '🌺', greet: 'Happy Onam!', effect: 'flower', grad: 'bg-gradient-to-r from-yellow-400 via-orange-400 to-red-400', deco: 'flower' },
        { id: 'navaratri', year: 2025, month: 8, day: 22, window: 9, name: 'Navaratri', icon: '🔱', sec: '💃', greet: 'Happy Navaratri!', effect: 'flower', grad: 'bg-gradient-to-r from-red-600 via-orange-500 to-yellow-500', deco: 'trident' },
        { id: 'dussehra', year: 2025, month: 9, day: 2, window: 1, name: 'Dussehra', icon: '🏹', sec: '🌼', greet: 'Happy Dussehra!', effect: 'leaf', grad: 'bg-gradient-to-r from-yellow-400 via-orange-500 to-red-600', deco: 'bow' },
        { id: 'karwachauth', year: 2025, month: 9, day: 10, window: 0, name: 'Karwa Chauth', icon: '🌕', sec: '🥣', greet: 'Happy Karwa Chauth!', effect: 'moon', grad: 'bg-gradient-to-r from-red-600 via-pink-600 to-purple-600', deco: 'moon' },
        { id: 'diwali', year: 2025, month: 9, day: 20, window: 3, name: 'Diwali', icon: '🪔', sec: '✨', greet: 'Happy Diwali!', effect: 'confetti', grad: 'bg-gradient-to-r from-yellow-300 via-orange-500 to-red-600', deco: 'diya' },
        { id: 'chhath', year: 2025, month: 9, day: 27, window: 3, name: 'Chhath Puja', icon: '🌅', sec: '🕉️', greet: 'Happy Chhath Puja!', effect: 'sun', grad: 'bg-gradient-to-r from-orange-500 via-yellow-500 to-red-500', deco: 'sun' },
        { id: 'lohri', year: 2025, month: 0, day: 13, window: 0, name: 'Lohri', icon: '🔥', sec: '🥜', greet: 'Happy Lohri!', effect: 'bonfire', grad: 'bg-gradient-to-r from-red-500 via-orange-500 to-yellow-500', deco: 'bonfire' },
        { id: 'basant', year: 2025, month: 1, day: 2, window: 0, name: 'Basant Panchami', icon: '🪁', sec: '🌼', greet: 'Happy Basant Panchami!', effect: 'kite', grad: 'bg-gradient-to-r from-yellow-400 via-orange-300 to-yellow-600', deco: 'kite' },
        { id: 'gudipadwa', year: 2025, month: 2, day: 30, window: 1, name: 'Gudi Padwa', icon: '🪁', sec: '🎋', greet: 'Happy Gudi Padwa!', effect: 'flower', grad: 'bg-gradient-to-r from-green-500 via-yellow-500 to-orange-500', deco: 'gudi' },
        { id: 'mahavir', year: 2025, month: 3, day: 10, window: 0, name: 'Mahavir Jayanti', icon: '🕉️', sec: '🙏', greet: 'Happy Mahavir Jayanti', effect: 'flower', grad: 'bg-gradient-to-r from-yellow-500 via-orange-400 to-red-500', deco: 'peace' },
        { id: 'baisakhi', year: 2025, month: 3, day: 14, window: 0, name: 'Baisakhi', icon: '🌾', sec: '🥁', greet: 'Happy Baisakhi!', effect: 'baisakhi', grad: 'bg-gradient-to-r from-yellow-500 via-orange-500 to-red-600', deco: 'harvest' },
        { id: 'ambedkarjayanti', year: 2025, month: 3, day: 14, window: 0, name: 'Ambedkar Jayanti', icon: '⚖️', sec: '💐', greet: 'Happy Ambedkar Jayanti!', effect: 'ambedkar', grad: 'bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-800', deco: 'book' },
        { id: 'buddha', year: 2025, month: 4, day: 12, window: 0, name: 'Buddha Purnima', icon: '🏵️', sec: '🧘', greet: 'Happy Buddha Purnima', effect: 'flower', grad: 'bg-gradient-to-r from-orange-300 via-yellow-200 to-orange-500', deco: 'lotus' },
        { id: 'mothers', year: 2025, month: 4, day: 11, window: 0, name: 'Mother\'s Day', icon: '👩‍👧‍👦', sec: '💐', greet: 'Happy Mother\'s Day!', effect: 'hearts', grad: 'bg-gradient-to-r from-pink-400 via-rose-400 to-red-400', deco: 'heart' },
        { id: 'fathers', year: 2025, month: 5, day: 15, window: 0, name: 'Father\'s Day', icon: '👨‍👧‍👦', sec: '👔', greet: 'Happy Father\'s Day!', effect: 'sparkle', grad: 'bg-gradient-to-r from-blue-500 via-indigo-500 to-blue-700', deco: 'tie' },
        { id: 'gurunanak', year: 2025, month: 10, day: 5, window: 0, name: 'Guru Nanak Jayanti', icon: '🙏', sec: '🕯️', greet: 'Happy Gurpurab!', effect: 'flower', grad: 'bg-gradient-to-r from-orange-500 via-yellow-400 to-orange-600', deco: 'khanda' },

        // 2026
        { id: 'cny', year: 2026, month: 1, day: 17, window: 3, name: 'Chinese New Year', icon: '🐉', sec: '🧧', greet: 'Gong Xi Fa Cai!', effect: 'confetti', grad: 'bg-gradient-to-r from-red-600 via-yellow-500 to-red-600', deco: 'dragon' },
        { id: 'shivaratri', year: 2026, month: 1, day: 15, window: 1, name: 'Maha Shivaratri', icon: '🕉️', sec: '🔱', greet: 'Har Har Mahadev!', effect: 'shivaratri', grad: 'bg-gradient-to-r from-blue-700 via-purple-600 to-gray-800', deco: 'trident' },
        { id: 'holi', year: 2026, month: 2, day: 4, window: 1, name: 'Holi', icon: '🎨', sec: '🌈', greet: 'Happy Holi!', effect: 'holi', grad: 'bg-gradient-to-r from-pink-500 via-purple-500 to-yellow-500', deco: 'colors' },
        { id: 'ugadi', year: 2026, month: 2, day: 19, window: 1, name: 'Ugadi', icon: '🥭', sec: '🌿', greet: 'Happy Ugadi!', effect: 'ugadi', grad: 'bg-gradient-to-r from-green-500 via-yellow-400 to-green-600', deco: 'mango' },
        { id: 'eidfitr', year: 2026, month: 2, day: 20, window: 2, name: 'Eid al-Fitr', icon: '🌙', sec: '🤲', greet: 'Eid Mubarak!', effect: 'eid', grad: 'bg-gradient-to-r from-green-600 via-emerald-400 to-teal-600', deco: 'moon' },
        { id: 'ramnavami', year: 2026, month: 2, day: 27, window: 0, name: 'Sri Rama Navami', icon: '🏹', sec: '🚩', greet: 'Jai Shri Ram!', effect: 'ramnavami', grad: 'bg-gradient-to-r from-orange-500 via-yellow-500 to-red-500', deco: 'bow' },
        { id: 'hanuman', year: 2026, month: 3, day: 2, window: 1, name: 'Hanuman Jayanti', icon: '🙏', sec: '💪', greet: 'Jai Bajrangbali!', effect: 'hanuman', grad: 'bg-gradient-to-r from-orange-600 via-red-500 to-yellow-500', deco: 'mace' },
        { id: 'goodfriday', year: 2026, month: 3, day: 3, window: 0, name: 'Good Friday', icon: '✝️', sec: '🕯️', greet: 'Blessed Good Friday', effect: 'candle', grad: 'bg-gradient-to-r from-gray-500 via-gray-400 to-gray-600', deco: 'cross' },
        { id: 'easter', year: 2026, month: 3, day: 5, window: 0, name: 'Easter', icon: '🥚', sec: '🐰', greet: 'Happy Easter!', effect: 'sparkle', grad: 'bg-gradient-to-r from-yellow-300 via-pink-300 to-purple-300', deco: 'egg' },
        { id: 'eidadha', year: 2026, month: 4, day: 27, window: 2, name: 'Eid al-Adha', icon: '🕌', sec: '🐑', greet: 'Eid Mubarak!', effect: 'lantern', grad: 'bg-gradient-to-r from-green-700 via-emerald-600 to-teal-700', deco: 'lantern' },
        { id: 'rathyatra', year: 2026, month: 6, day: 16, window: 1, name: 'Rath Yatra', icon: '🎡', sec: '🚩', greet: 'Jai Jagannath!', effect: 'flower', grad: 'bg-gradient-to-r from-yellow-500 via-red-500 to-black', deco: 'chariot' },
        { id: 'muharram', year: 2026, month: 6, day: 16, window: 1, name: 'Islamic New Year', icon: '☪️', sec: '📅', greet: 'Blessed Muharram', effect: 'moon', grad: 'bg-gradient-to-r from-green-800 via-gray-700 to-black', deco: 'moon' },
        { id: 'rakhi', year: 2026, month: 7, day: 28, window: 1, name: 'Raksha Bandhan', icon: '🧵', sec: '✨', greet: 'Happy Raksha Bandhan!', effect: 'rakhi', grad: 'bg-gradient-to-r from-orange-400 via-pink-400 to-red-500', deco: 'rakhi' },
        { id: 'janmashtami', year: 2026, month: 8, day: 4, window: 1, name: 'Janmashtami', icon: '🪈', sec: '🦚', greet: 'Happy Janmashtami!', effect: 'peacock', grad: 'bg-gradient-to-r from-blue-500 via-yellow-400 to-green-500', deco: 'flute' },
        { id: 'ganesh', year: 2026, month: 8, day: 14, window: 5, name: 'Ganesh Chaturthi', icon: '🐘', sec: '🕉️', greet: 'Happy Ganesh Chaturthi!', effect: 'flower', grad: 'bg-gradient-to-r from-orange-400 via-red-500 to-yellow-500', deco: 'modak' },
        { id: 'onam', year: 2026, month: 7, day: 26, window: 2, name: 'Onam', icon: '⛵', sec: '🌺', greet: 'Happy Onam!', effect: 'flower', grad: 'bg-gradient-to-r from-yellow-400 via-orange-400 to-red-400', deco: 'flower' },
        { id: 'navaratri', year: 2026, month: 9, day: 11, window: 9, name: 'Navaratri', icon: '🔱', sec: '💃', greet: 'Happy Navaratri!', effect: 'flower', grad: 'bg-gradient-to-r from-red-600 via-orange-500 to-yellow-500', deco: 'trident' },
        { id: 'dussehra', year: 2026, month: 9, day: 20, window: 1, name: 'Dussehra', icon: '🏹', sec: '🌼', greet: 'Happy Dussehra!', effect: 'leaf', grad: 'bg-gradient-to-r from-yellow-400 via-orange-500 to-red-600', deco: 'bow' },
        { id: 'karwachauth', year: 2026, month: 9, day: 29, window: 0, name: 'Karwa Chauth', icon: '🌕', sec: '🥣', greet: 'Happy Karwa Chauth!', effect: 'moon', grad: 'bg-gradient-to-r from-red-600 via-pink-600 to-purple-600', deco: 'moon' },
        { id: 'diwali', year: 2026, month: 10, day: 8, window: 3, name: 'Diwali', icon: '🪔', sec: '✨', greet: 'Happy Diwali!', effect: 'confetti', grad: 'bg-gradient-to-r from-yellow-300 via-orange-500 to-red-600', deco: 'diya' },
        { id: 'lohri', year: 2026, month: 0, day: 13, window: 0, name: 'Lohri', icon: '🔥', sec: '🥜', greet: 'Happy Lohri!', effect: 'bonfire', grad: 'bg-gradient-to-r from-red-500 via-orange-500 to-yellow-500', deco: 'bonfire' },
        { id: 'basant', year: 2026, month: 0, day: 23, window: 0, name: 'Basant Panchami', icon: '🪁', sec: '🌼', greet: 'Happy Basant Panchami!', effect: 'kite', grad: 'bg-gradient-to-r from-yellow-400 via-orange-300 to-yellow-600', deco: 'kite' },
        { id: 'chhath', year: 2026, month: 10, day: 13, window: 3, name: 'Chhath Puja', icon: '🌅', sec: '🕉️', greet: 'Happy Chhath Puja!', effect: 'sun', grad: 'bg-gradient-to-r from-orange-500 via-yellow-500 to-red-500', deco: 'sun' },
        { id: 'gudipadwa', year: 2026, month: 2, day: 19, window: 1, name: 'Gudi Padwa', icon: '🪁', sec: '🎋', greet: 'Happy Gudi Padwa!', effect: 'flower', grad: 'bg-gradient-to-r from-green-500 via-yellow-500 to-orange-500', deco: 'gudi' },
        { id: 'mahavir', year: 2026, month: 2, day: 31, window: 0, name: 'Mahavir Jayanti', icon: '🕉️', sec: '🙏', greet: 'Happy Mahavir Jayanti', effect: 'flower', grad: 'bg-gradient-to-r from-yellow-500 via-orange-400 to-red-500', deco: 'peace' },
        { id: 'baisakhi', year: 2026, month: 3, day: 14, window: 0, name: 'Baisakhi', icon: '🌾', sec: '🥁', greet: 'Happy Baisakhi!', effect: 'baisakhi', grad: 'bg-gradient-to-r from-yellow-500 via-orange-500 to-red-600', deco: 'harvest' },
        { id: 'ambedkarjayanti', year: 2026, month: 3, day: 14, window: 0, name: 'Ambedkar Jayanti', icon: '⚖️', sec: '💐', greet: 'Happy Ambedkar Jayanti!', effect: 'ambedkar', grad: 'bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-800', deco: 'book' },
        { id: 'mothers', year: 2026, month: 4, day: 10, window: 0, name: 'Mother\'s Day', icon: '👩‍👧‍👦', sec: '💐', greet: 'Happy Mother\'s Day!', effect: 'hearts', grad: 'bg-gradient-to-r from-pink-400 via-rose-400 to-red-400', deco: 'heart' },
        { id: 'buddha', year: 2026, month: 4, day: 31, window: 0, name: 'Buddha Purnima', icon: '🏵️', sec: '🧘', greet: 'Happy Buddha Purnima', effect: 'flower', grad: 'bg-gradient-to-r from-orange-300 via-yellow-200 to-orange-500', deco: 'lotus' },
        { id: 'fathers', year: 2026, month: 5, day: 21, window: 0, name: 'Father\'s Day', icon: '👨‍👧‍👦', sec: '👔', greet: 'Happy Father\'s Day!', effect: 'sparkle', grad: 'bg-gradient-to-r from-blue-500 via-indigo-500 to-blue-700', deco: 'tie' },
        { id: 'gurunanak', year: 2026, month: 10, day: 24, window: 0, name: 'Guru Nanak Jayanti', icon: '🙏', sec: '🕯️', greet: 'Happy Gurpurab!', effect: 'flower', grad: 'bg-gradient-to-r from-orange-500 via-yellow-400 to-orange-600', deco: 'khanda' },

        // 2027
        { id: 'lohri', year: 2027, month: 0, day: 13, window: 0, name: 'Lohri', icon: '🔥', sec: '🥜', greet: 'Happy Lohri!', effect: 'bonfire', grad: 'bg-gradient-to-r from-red-500 via-orange-500 to-yellow-500', deco: 'bonfire' },
        { id: 'cny', year: 2027, month: 1, day: 6, window: 3, name: 'Chinese New Year', icon: '🐉', sec: '🧧', greet: 'Gong Xi Fa Cai!', effect: 'confetti', grad: 'bg-gradient-to-r from-red-600 via-yellow-500 to-red-600', deco: 'dragon' },
        { id: 'basant', year: 2027, month: 1, day: 11, window: 0, name: 'Basant Panchami', icon: '🪁', sec: '🌼', greet: 'Happy Basant Panchami!', effect: 'kite', grad: 'bg-gradient-to-r from-yellow-400 via-orange-300 to-yellow-600', deco: 'kite' },
        { id: 'shivaratri', year: 2027, month: 2, day: 6, window: 1, name: 'Maha Shivaratri', icon: '🕉️', sec: '🔱', greet: 'Har Har Mahadev!', effect: 'shivaratri', grad: 'bg-gradient-to-r from-blue-700 via-purple-600 to-gray-800', deco: 'trident' },
        { id: 'eidfitr', year: 2027, month: 2, day: 10, window: 2, name: 'Eid al-Fitr', icon: '🌙', sec: '🤲', greet: 'Eid Mubarak!', effect: 'eid', grad: 'bg-gradient-to-r from-green-600 via-emerald-400 to-teal-600', deco: 'moon' },
        { id: 'holi', year: 2027, month: 2, day: 22, window: 1, name: 'Holi', icon: '🎨', sec: '🌈', greet: 'Happy Holi!', effect: 'holi', grad: 'bg-gradient-to-r from-pink-500 via-purple-500 to-yellow-500', deco: 'colors' },
        { id: 'goodfriday', year: 2027, month: 2, day: 26, window: 0, name: 'Good Friday', icon: '✝️', sec: '🕯️', greet: 'Blessed Good Friday', effect: 'candle', grad: 'bg-gradient-to-r from-gray-500 via-gray-400 to-gray-600', deco: 'cross' },
        { id: 'easter', year: 2027, month: 2, day: 28, window: 1, name: 'Easter', icon: '🥚', sec: '🐰', greet: 'Happy Easter!', effect: 'sparkle', grad: 'bg-gradient-to-r from-yellow-300 via-pink-300 to-purple-300', deco: 'egg' },
        { id: 'ugadi', year: 2027, month: 3, day: 7, window: 1, name: 'Ugadi', icon: '🥭', sec: '🌿', greet: 'Happy Ugadi!', effect: 'ugadi', grad: 'bg-gradient-to-r from-green-500 via-yellow-400 to-green-600', deco: 'mango' },
        { id: 'gudipadwa', year: 2027, month: 3, day: 7, window: 1, name: 'Gudi Padwa', icon: '🪁', sec: '🎋', greet: 'Happy Gudi Padwa!', effect: 'flower', grad: 'bg-gradient-to-r from-green-500 via-yellow-500 to-orange-500', deco: 'gudi' },
        { id: 'baisakhi', year: 2027, month: 3, day: 14, window: 0, name: 'Baisakhi', icon: '🌾', sec: '🥁', greet: 'Happy Baisakhi!', effect: 'baisakhi', grad: 'bg-gradient-to-r from-yellow-500 via-orange-500 to-red-600', deco: 'harvest' },
        { id: 'ambedkarjayanti', year: 2027, month: 3, day: 14, window: 0, name: 'Ambedkar Jayanti', icon: '⚖️', sec: '💐', greet: 'Happy Ambedkar Jayanti!', effect: 'ambedkar', grad: 'bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-800', deco: 'book' },
        { id: 'ramnavami', year: 2027, month: 3, day: 15, window: 1, name: 'Sri Rama Navami', icon: '🏹', sec: '🚩', greet: 'Jai Shri Ram!', effect: 'ramnavami', grad: 'bg-gradient-to-r from-orange-500 via-yellow-500 to-red-500', deco: 'bow' },
        { id: 'mahavir', year: 2027, month: 3, day: 19, window: 0, name: 'Mahavir Jayanti', icon: '🕉️', sec: '🙏', greet: 'Happy Mahavir Jayanti', effect: 'flower', grad: 'bg-gradient-to-r from-yellow-500 via-orange-400 to-red-500', deco: 'peace' },
        { id: 'mothers', year: 2027, month: 4, day: 9, window: 0, name: 'Mother\'s Day', icon: '👩‍👧‍👦', sec: '💐', greet: 'Happy Mother\'s Day!', effect: 'hearts', grad: 'bg-gradient-to-r from-pink-400 via-rose-400 to-red-400', deco: 'heart' },
        { id: 'eidadha', year: 2027, month: 4, day: 16, window: 2, name: 'Eid al-Adha', icon: '🕌', sec: '🐑', greet: 'Eid Mubarak!', effect: 'lantern', grad: 'bg-gradient-to-r from-green-700 via-emerald-600 to-teal-700', deco: 'lantern' },
        { id: 'buddha', year: 2027, month: 4, day: 20, window: 0, name: 'Buddha Purnima', icon: '🏵️', sec: '🧘', greet: 'Happy Buddha Purnima', effect: 'flower', grad: 'bg-gradient-to-r from-orange-300 via-yellow-200 to-orange-500', deco: 'lotus' },
        { id: 'muharram', year: 2027, month: 5, day: 15, window: 1, name: 'Islamic New Year', icon: '☪️', sec: '📅', greet: 'Blessed Muharram', effect: 'moon', grad: 'bg-gradient-to-r from-green-800 via-gray-700 to-black', deco: 'moon' },
        { id: 'fathers', year: 2027, month: 5, day: 20, window: 0, name: 'Father\'s Day', icon: '👨‍👧‍👦', sec: '👔', greet: 'Happy Father\'s Day!', effect: 'sparkle', grad: 'bg-gradient-to-r from-blue-500 via-indigo-500 to-blue-700', deco: 'tie' },
        { id: 'rathyatra', year: 2027, month: 6, day: 5, window: 1, name: 'Rath Yatra', icon: '🎡', sec: '🚩', greet: 'Jai Jagannath!', effect: 'flower', grad: 'bg-gradient-to-r from-yellow-500 via-red-500 to-black', deco: 'chariot' },
        { id: 'milad', year: 2027, month: 7, day: 15, window: 1, name: 'Milad un-Nabi', icon: '🕌', sec: '💚', greet: 'Eid Milad un-Nabi Mubarak!', effect: 'lantern', grad: 'bg-gradient-to-r from-green-500 via-emerald-500 to-green-700', deco: 'lantern' },
        { id: 'rakhi', year: 2027, month: 7, day: 17, window: 1, name: 'Raksha Bandhan', icon: '🧵', sec: '✨', greet: 'Happy Raksha Bandhan!', effect: 'rakhi', grad: 'bg-gradient-to-r from-orange-400 via-pink-400 to-red-500', deco: 'rakhi' },
        { id: 'janmashtami', year: 2027, month: 7, day: 25, window: 1, name: 'Janmashtami', icon: '🪈', sec: '🦚', greet: 'Happy Janmashtami!', effect: 'peacock', grad: 'bg-gradient-to-r from-blue-500 via-yellow-400 to-green-500', deco: 'flute' },
        { id: 'ganesh', year: 2027, month: 8, day: 4, window: 5, name: 'Ganesh Chaturthi', icon: '🐘', sec: '🕉️', greet: 'Happy Ganesh Chaturthi!', effect: 'flower', grad: 'bg-gradient-to-r from-orange-400 via-red-500 to-yellow-500', deco: 'modak' },
        { id: 'onam', year: 2027, month: 8, day: 12, window: 2, name: 'Onam', icon: '⛵', sec: '🌺', greet: 'Happy Onam!', effect: 'flower', grad: 'bg-gradient-to-r from-yellow-400 via-orange-400 to-red-400', deco: 'flower' },
        { id: 'navaratri', year: 2027, month: 8, day: 30, window: 9, name: 'Navaratri', icon: '🔱', sec: '💃', greet: 'Happy Navaratri!', effect: 'flower', grad: 'bg-gradient-to-r from-red-600 via-orange-500 to-yellow-500', deco: 'trident' },
        { id: 'dussehra', year: 2027, month: 9, day: 9, window: 1, name: 'Dussehra', icon: '🏹', sec: '🌼', greet: 'Happy Dussehra!', effect: 'leaf', grad: 'bg-gradient-to-r from-yellow-400 via-orange-500 to-red-600', deco: 'bow' },
        { id: 'karwachauth', year: 2027, month: 9, day: 18, window: 0, name: 'Karwa Chauth', icon: '🌕', sec: '🥣', greet: 'Happy Karwa Chauth!', effect: 'moon', grad: 'bg-gradient-to-r from-red-600 via-pink-600 to-purple-600', deco: 'moon' },
        { id: 'diwali', year: 2027, month: 9, day: 29, window: 3, name: 'Diwali', icon: '🪔', sec: '✨', greet: 'Happy Diwali!', effect: 'diya', grad: 'bg-gradient-to-r from-yellow-300 via-orange-500 to-red-600', deco: 'diya' },
        { id: 'chhath', year: 2027, month: 10, day: 4, window: 3, name: 'Chhath Puja', icon: '🌅', sec: '🕉️', greet: 'Happy Chhath Puja!', effect: 'sun', grad: 'bg-gradient-to-r from-orange-500 via-yellow-500 to-red-500', deco: 'sun' },
        { id: 'gurunanak', year: 2027, month: 10, day: 14, window: 0, name: 'Guru Nanak Jayanti', icon: '🙏', sec: '🕯️', greet: 'Happy Gurpurab!', effect: 'flower', grad: 'bg-gradient-to-r from-orange-500 via-yellow-400 to-orange-600', deco: 'khanda' },
    ];

    const todayMs = Date.UTC(year, month, day);
    for (const f of festivals) {
        if (f.year === year || f.year === year - 1) {
            const startMs = Date.UTC(f.year, f.month, f.day);
            const endMs = startMs + f.window * 86400000;
            if (todayMs >= startMs && todayMs <= endMs) {
                yield {
                    id: f.id,
                    name: f.name,
                    icon: f.icon,
                    secondaryIcon: f.sec,
                    greeting: f.greet,
                    effect: f.effect,
                    textGradient: f.grad,
                    logoDecoration: f.deco
                };
            }
        }
    }

    // --- Seasons Logic (Fallback) ---
    // Winter (Dec, Jan, Feb)
    if (month === 11 || month === 0 || month === 1) {
        yield {
            id: 'winter',
            name: 'Winter',
            icon: '❄️',
            secondaryIcon: '☃️',
            greeting: 'Stay Warm!',
            effect: 'snow',
            textGradient: 'bg-gradient-to-r from-blue-400 via-cyan-400 to-teal-400',
            logoDecoration: 'snow-cap'
        };
    }
}
// Get all currently active themes as an array (non-seasonal festivals only for multi-display)
export const getAllActiveThemes = () => {
    const allThemes = Array.from(getActiveThemes()).filter(Boolean);
    // Filter out generic seasons (winter/summer/etc.) so we only show actual festivals
    const festivals = allThemes.filter(t => !['winter', 'summer', 'autumn', 'spring', 'monsoon'].includes(t.id));
    return festivals.length > 0 ? festivals : allThemes;
};

// Returns all active themes as an array for multi-festival support
export const useAllSeasonalThemes = () => {
    const themes = useMemo(() => getAllActiveThemes(), []);
    return themes;
};

// Returns the primary (highest priority) theme for backward compatibility
export const useSeasonalTheme = () => {
    const theme = useMemo(() => {
        const themes = getAllActiveThemes();
        if (themes.length === 0) return null;
        // Last theme has highest priority (variable festivals defined later override fixed ones)
        return themes[themes.length - 1];
    }, []);

    return theme;
};
