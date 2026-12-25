import type { Category, Season, Section, Template } from './model';

export interface Defaults {
    categories: Category[];
    templates:  Template[];
}

// Ids are stored in user data: never change or reuse one. Item ids derive from the item name.
const categories: Category[] = [
    { id: 'cat-clothing',      name: 'Clothing' },
    { id: 'cat-toiletries',    name: 'Toiletries' },
    { id: 'cat-electronics',   name: 'Electronics' },
    { id: 'cat-documents',     name: 'Travel documents' },
    { id: 'cat-entertainment', name: 'Entertainment' },
    { id: 'cat-gifts',         name: 'Gifts' },
    { id: 'cat-home',          name: 'Home preparation' },
];

interface Extra {
    season?: Season;
    notes?:  string;
}

type Row = [name: string, category: string, extra?: Extra];

const summer: Extra = { season: 'summer' };
const winter: Extra = { season: 'winter' };

function template(id: string, name: string, pack: Row[], prepare: Row[] = []): Template {
    const items = (rows: Row[], section: Section) => rows.map(([itemName, category, extra]) => ({
        id:         `${id}-${itemName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name:       itemName,
        categoryId: `cat-${category}`,
        section,
        notes:      extra?.notes ?? '',
        season:     extra?.season ?? null,
    }));
    return { id, name, items: [...items(pack, 'pack'), ...items(prepare, 'prepare')] };
}

export const DEFAULTS: Defaults = {
    categories,
    templates: [
        template('tpl-weekend', 'Weekend getaway', [
            ['Underwear', 'clothing'], ['Socks', 'clothing'], ['Shirts', 'clothing'], ['Trousers', 'clothing'], ['Pyjamas', 'clothing'],
            ['Shorts', 'clothing', summer], ['Warm sweater', 'clothing', winter],
            ['Toothbrush', 'toiletries'], ['Toothpaste', 'toiletries'], ['Deodorant', 'toiletries'], ['Sunscreen', 'toiletries', summer],
            ['Phone charger', 'electronics'], ['Wallet', 'documents'], ['Book', 'entertainment'],
        ], [
            ['Lock doors and windows', 'home'], ['Take out rubbish', 'home'],
        ]),
        template('tpl-week', 'Week away', [
            ['7 pairs of underwear', 'clothing'], ['7 pairs of socks', 'clothing'], ['Shirts', 'clothing'], ['Trousers', 'clothing'],
            ['Pyjamas', 'clothing'], ['Comfortable shoes', 'clothing'], ['Shorts', 'clothing', summer], ['Swimsuit', 'clothing', summer],
            ['Warm coat', 'clothing', winter], ['Gloves', 'clothing', winter],
            ['Toothbrush', 'toiletries'], ['Toothpaste', 'toiletries'], ['Deodorant', 'toiletries'], ['Shampoo', 'toiletries'], ['Razor', 'toiletries'],
            ['Medications', 'toiletries'], ['Sunscreen', 'toiletries', summer], ['Lip balm', 'toiletries', winter],
            ['Phone charger', 'electronics'], ['Wallet', 'documents'], ['Travel insurance details', 'documents'], ['Book', 'entertainment'],
        ], [
            ['Arrange mail hold', 'home'], ['Water plants', 'home'], ['Empty the fridge', 'home'], ['Set thermostat', 'home'],
            ['Check in online', 'documents'],
        ]),
        template('tpl-ski', 'Ski holiday', [
            ['Ski jacket', 'clothing'], ['Ski trousers', 'clothing'], ['Base layers', 'clothing'], ['Ski socks', 'clothing'],
            ['Ski gloves', 'clothing'], ['Warm hat', 'clothing'], ['Neck warmer', 'clothing'], ['Helmet', 'clothing'], ['Goggles', 'clothing'],
            ['Sunscreen', 'toiletries'], ['Lip balm', 'toiletries'], ['Lift passes', 'documents'],
        ], [
            ['Service skis', 'home', { notes: 'Wax and sharpen edges' }], ['Book ski hire', 'documents'],
        ]),
        template('tpl-kids', 'Travelling with kids', [
            ['Kids clothes', 'clothing'], ['Spare outfit in carry-on', 'clothing'], ['Sun hats', 'clothing', summer], ['Kids snow gear', 'clothing', winter],
            ['Kids toothbrushes', 'toiletries'], ['Children\'s medicine', 'toiletries'], ['Wipes', 'toiletries'],
            ['Favourite soft toy', 'entertainment'], ['Colouring books and crayons', 'entertainment'], ['Card games', 'entertainment'],
            ['Kids headphones', 'electronics'],
        ], [
            ['Download shows for the trip', 'entertainment'], ['Check car seat arrangements', 'documents'],
        ]),
        template('tpl-christmas', 'Christmas', [
            ['Presents', 'gifts'], ['Wrapping paper and tape', 'gifts'], ['Christmas cards', 'gifts'], ['Festive outfit', 'clothing'],
        ], [
            ['Buy presents', 'gifts'], ['Wrap presents', 'gifts', { notes: 'Leave unwrapped if flying' }], ['Turn off Christmas lights', 'home'],
        ]),
        template('tpl-electronics', 'Travel electronics', [
            ['Phone charger', 'electronics'], ['Laptop and charger', 'electronics'], ['Headphones', 'electronics'], ['Power bank', 'electronics'],
            ['Camera', 'electronics'], ['Plug adapter', 'electronics'], ['E-reader', 'entertainment'],
        ], [
            ['Charge all devices', 'electronics'], ['Download offline maps', 'electronics'],
        ]),
        template('tpl-hiking', 'Hiking holiday', [
            ['Hiking boots', 'clothing'], ['Hiking socks', 'clothing'], ['Waterproof jacket', 'clothing'], ['Quick-dry trousers', 'clothing'],
            ['Sun hat', 'clothing', summer], ['Insulated jacket', 'clothing', winter],
            ['Blister plasters', 'toiletries'], ['Insect repellent', 'toiletries', summer], ['Sunscreen', 'toiletries'],
            ['Head torch', 'electronics'], ['Trail maps', 'documents'],
        ], [
            ['Break in new boots', 'clothing'], ['Check trail conditions', 'documents'],
        ]),
        template('tpl-caribbean', 'Caribbean travel', [
            ['Passport', 'documents'], ['Swimsuit', 'clothing'], ['Sandals', 'clothing'], ['Light shirts', 'clothing'], ['Sun hat', 'clothing'],
            ['Sunglasses', 'clothing'], ['Sunscreen', 'toiletries', { notes: 'Reef safe' }], ['After-sun lotion', 'toiletries'],
            ['Insect repellent', 'toiletries'],
        ], [
            ['Check passport expiry', 'documents'], ['Check entry requirements', 'documents'],
        ]),
    ],
};
