import json
import os
import re
import secrets
from decimal import Decimal
from app import create_app
from extensions import db
from models import Admin, Category, FoodItem, FoodVariant, RestaurantSettings, Review
from auth import hash_password


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


CATEGORIES_DATA = [
    {
        "name": "Mandi",
        "slug": "mandi",
        "description": "Traditional slow-cooked Arabian Mandi served over aromatic saffron basmati rice.",
        "image_url": "/static/images/hero-mandi.png",
        "display_order": 1,
    },
    {
        "name": "Biryani",
        "slug": "biryani",
        "description": "Layered royal biryanis slow-sealed with fragrant spices in Single, Couple, Family, and Jumbo packs.",
        "image_url": "/static/images/category-biryani.png",
        "display_order": 2,
    },
    {
        "name": "Non-Veg Starters",
        "slug": "non-veg-starters",
        "description": "Char-grilled tandoori tikkas, fiery Arabian & Indo-Arabian chicken and mutton starters.",
        "image_url": "/static/images/category-starters.png",
        "display_order": 3,
    },
    {
        "name": "Fish and Seafood",
        "slug": "fish-and-seafood",
        "description": "Crisp coastal-spiced fish fillets and aromatic pepper & chilli prawns.",
        "image_url": "/static/images/category-seafood.png",
        "display_order": 4,
    },
    {
        "name": "Soups",
        "slug": "soups",
        "description": "Hot, comforting Arabian and Indo-Chinese broths in Veg, Non-Veg, and 1/2 portions.",
        "image_url": "/static/images/category-soups.png",
        "display_order": 5,
    },
    {
        "name": "Special Dishes",
        "slug": "special-dishes",
        "description": "House signature feasts crafted for celebrations and shared tables.",
        "image_url": "/static/images/hero-mandi.png",
        "display_order": 6,
    },
]

# Exact dishes and prices extracted from the 3 provided menu reference photographs.
# No names or prices invented; overlapping Biryani entries across Photo 2 & Photo 3
# and glare/typo entries are marked `needs_admin_verification=True` for admin review.
MENU_ITEMS = [
    # ==================== SOUPS (Photo 3) ====================
    {
        "category": "soups",
        "name": "Manchow Soup",
        "description": "Savory spiced soup available in Veg, Non-Veg (N/V), and 1/2 portion.",
        "image_url": "/static/images/category-soups.png",
        "is_veg": True,
        "source_photo": "photo_3",
        "needs_admin_verification": True,
        "verification_note": "Menu header lists VEG (159), N/V (189), and 1/2 (199). Confirm whether '1/2' refers to a half-portion or 1x2 share bowl.",
        "variants": [("Veg", 159), ("N/V", 189), ("1/2", 199)],
    },
    {
        "category": "soups",
        "name": "Sweet Corn Soup",
        "description": "Comforting sweet corn soup available in Veg, Non-Veg (N/V), and 1/2 portion.",
        "image_url": "/static/images/category-soups.png",
        "is_veg": True,
        "source_photo": "photo_3",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'SWEET CORN'. Confirm '1/2' column label (199) in admin.",
        "variants": [("Veg", 159), ("N/V", 189), ("1/2", 199)],
    },
    {
        "category": "soups",
        "name": "Hot 'N' Sour Soup",
        "description": "Tangy peppered hot and sour broth in Veg, Non-Veg (N/V), and 1/2 portion.",
        "image_url": "/static/images/category-soups.png",
        "is_veg": True,
        "source_photo": "photo_3",
        "needs_admin_verification": True,
        "verification_note": "Confirm '1/2' column label (199) in admin.",
        "variants": [("Veg", 159), ("N/V", 189), ("1/2", 199)],
    },
    {
        "category": "soups",
        "name": "Schezwan Soup",
        "description": "Bold spiced Schezwan broth available in Veg, Non-Veg (N/V), and 1/2 portion.",
        "image_url": "/static/images/category-soups.png",
        "is_veg": True,
        "source_photo": "photo_3",
        "needs_admin_verification": True,
        "verification_note": "Confirm '1/2' column label (199) in admin.",
        "variants": [("Veg", 159), ("N/V", 189), ("1/2", 199)],
    },
    {
        "category": "soups",
        "name": "Brunt Garlic Soup",
        "description": "Aromatic roasted garlic broth available in Veg, Non-Veg (N/V), and 1/2 portion.",
        "image_url": "/static/images/category-soups.png",
        "is_veg": True,
        "source_photo": "photo_3",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'BRUNT GARLIC SOUP' on Photo 3; confirm spelling ('Burnt Garlic Soup') and '1/2' label.",
        "variants": [("Veg", 159), ("N/V", 189), ("1/2", 199)],
    },
    {
        "category": "soups",
        "name": "Mutton Bone Soup",
        "description": "Slow-simmered traditional spiced mutton bone broth.",
        "image_url": "/static/images/category-soups.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_3",
        "needs_admin_verification": False,
        "variants": [("N/V", 189)],
    },

    # ==================== BIRYANI (Photo 2: Single / Family Pack / Jumbo) ====================
    {
        "category": "biryani",
        "name": "Chicken Dum Biryani (Menu Sheet A)",
        "description": "Classic dum-cooked chicken biryani. Listed on Menu Photo 2 with Single, Family Pack, and Jumbo options.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_2",
        "needs_admin_verification": True,
        "verification_note": "Price/pack conflict between Photo 2 (220/599/889, 3 packs) and Photo 3 (269/499/799/1499, 4 packs). Verify active price sheet.",
        "variants": [("Single", 220), ("Family Pack", 599), ("Jumbo", 889)],
    },
    {
        "category": "biryani",
        "name": "Habibi Spl Chicken Biryani (Menu Sheet A)",
        "description": "Signature house chicken biryani. Listed on Menu Photo 2 with Single, Family Pack, and Jumbo options.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_2",
        "needs_admin_verification": True,
        "verification_note": "Price/pack conflict between Photo 2 (299/619/899) and Photo 3 (329/599/959/1599). Verify active price sheet.",
        "variants": [("Single", 299), ("Family Pack", 619), ("Jumbo", 899)],
    },
    {
        "category": "biryani",
        "name": "Chicken Fry Biryani (Menu Sheet A)",
        "description": "Spiced fried chicken layered over fragrant biryani rice (Menu Photo 2 pricing).",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": True,
        "verification_note": "Price/pack conflict between Photo 2 (249/629/899) and Photo 3 (269/499/799/1499). Verify active price sheet.",
        "variants": [("Single", 249), ("Family Pack", 629), ("Jumbo", 899)],
    },
    {
        "category": "biryani",
        "name": "Mutton Fry Biryani (Menu Sheet A)",
        "description": "Tender roasted mutton pieces layered with saffron basmati biryani (Menu Photo 2 pricing).",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": True,
        "verification_note": "Price/pack conflict between Photo 2 (329/699/999) and Photo 3 (399/799/1099). Verify active price sheet.",
        "variants": [("Single", 329), ("Family Pack", 699), ("Jumbo", 999)],
    },
    {
        "category": "biryani",
        "name": "Mutton Ghee Roast Biryani",
        "description": "Rich ghee-roasted mutton cooked with aromatic spices and long-grain basmati rice.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 359), ("Family Pack", 719), ("Jumbo", 1099)],
    },
    {
        "category": "biryani",
        "name": "Mutton Mughlae Biryani",
        "description": "Mughlai-spiced royal mutton biryani with delicate nutty aromatics.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'Mutton Mughlae Biryani' on Photo 2; confirm spelling.",
        "variants": [("Single", 349), ("Family Pack", 689), ("Jumbo", 1089)],
    },
    {
        "category": "biryani",
        "name": "Mutton Afgani Biryani",
        "description": "Creamy Afghani-style spiced mutton biryani.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'Mutton Afgani Biryani' on Photo 2; confirm spelling.",
        "variants": [("Single", 359), ("Family Pack", 689), ("Jumbo", 1109)],
    },

    # ==================== BIRYANI (Photo 3: Single / Couple Pack / Family Pack / Jumbo) ====================
    {
        "category": "biryani",
        "name": "Chicken Dum Biryani (4-Pack Menu)",
        "description": "Classic dum-cooked chicken biryani with Couple Pack option (Menu Photo 3 pricing).",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_3",
        "needs_admin_verification": True,
        "verification_note": "Photo 3 includes Couple Pack (269/499/799/1499), differing from Photo 2 (220/599/889). Verify active menu sheet.",
        "variants": [("Single", 269), ("Couple Pack", 499), ("Family Pack", 799), ("Jumbo", 1499)],
    },
    {
        "category": "biryani",
        "name": "Chicken Fry Biryani (4-Pack Menu)",
        "description": "Crispy spiced chicken fry biryani with Couple Pack option (Menu Photo 3 pricing).",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_3",
        "needs_admin_verification": True,
        "verification_note": "Photo 3 includes Couple Pack (269/499/799/1499), differing from Photo 2 (249/629/899). Verify active menu sheet.",
        "variants": [("Single", 269), ("Couple Pack", 499), ("Family Pack", 799), ("Jumbo", 1499)],
    },
    {
        "category": "biryani",
        "name": "Chicken Boneless Biryani",
        "description": "Tender boneless chicken pieces layered with saffron-infused biryani rice.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_3",
        "needs_admin_verification": False,
        "variants": [("Couple Pack", 549), ("Family Pack", 899), ("Jumbo", 1599)],
    },
    {
        "category": "biryani",
        "name": "Chicken Keema Biryani",
        "description": "Minced spiced chicken keema cooked into aromatic basmati biryani.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_3",
        "needs_admin_verification": False,
        "variants": [("Couple Pack", 499), ("Family Pack", 899)],
    },
    {
        "category": "biryani",
        "name": "Lollipop Biryani",
        "description": "Flavorful chicken lollipops served atop fragrant spiced biryani.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_3",
        "needs_admin_verification": False,
        "variants": [("Single", 269), ("Couple Pack", 499), ("Family Pack", 799), ("Jumbo", 1499)],
    },
    {
        "category": "biryani",
        "name": "Habibi Spl Chicken Biryani (4-Pack Menu)",
        "description": "Signature house chicken biryani with Couple Pack option (Menu Photo 3 pricing).",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_3",
        "needs_admin_verification": True,
        "verification_note": "Photo 3 includes Couple Pack (329/599/959/1599), differing from Photo 2 (299/619/899). Verify active menu sheet.",
        "variants": [("Single", 329), ("Couple Pack", 599), ("Family Pack", 959), ("Jumbo", 1599)],
    },
    {
        "category": "biryani",
        "name": "Mutton Fry Biryani (4-Pack Menu)",
        "description": "Savory mutton fry biryani with Couple Pack option (Menu Photo 3 pricing).",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_3",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'MUTTON FRY' under Biryani's on Photo 3 (399/799/1099), differing from Photo 2 (329/699/999).",
        "variants": [("Single", 399), ("Couple Pack", 799), ("Family Pack", 1099)],
    },
    {
        "category": "biryani",
        "name": "Fish Biryani",
        "description": "Delicate spiced fish fillets layered with fragrant saffron biryani rice.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_3",
        "needs_admin_verification": False,
        "variants": [("Couple Pack", 599), ("Family Pack", 999)],
    },
    {
        "category": "biryani",
        "name": "Prawn's Biryani",
        "description": "Juicy spiced prawns layered into aromatic basmati biryani.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "source_photo": "photo_3",
        "needs_admin_verification": False,
        "variants": [("Couple Pack", 599), ("Family Pack", 999)],
    },

    # ==================== MANDI (Photo 2) ====================
    {
        "category": "mandi",
        "name": "Mutton Fry Mandi",
        "description": "Pan-roasted spiced mutton served on authentic smoked Arabian Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 319), ("Family Pack", 629), ("Jumbo", 899)],
    },
    {
        "category": "mandi",
        "name": "Mutton Juicy Mandi",
        "description": "Succulent slow-braised juicy mutton over fragrant saffron Mandi rice with nuts and raisins.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 349), ("Family Pack", 649), ("Jumbo", 899)],
    },
    {
        "category": "mandi",
        "name": "Mutton Ghree Roast Mandi",
        "description": "Aromatic ghee-roasted mutton served over traditional Arabian Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'Mutton Ghree Roast' on Photo 2; confirm spelling ('Mutton Ghee Roast Mandi').",
        "variants": [("Single", 379), ("Family Pack", 699), ("Jumbo", 919)],
    },
    {
        "category": "mandi",
        "name": "Mutton Madfoon Mandi",
        "description": "Foil-sealed underground-style tender mutton madfoon over spiced Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 359), ("Family Pack", 699), ("Jumbo", 959)],
    },
    {
        "category": "mandi",
        "name": "Afgani Mutton Mandi",
        "description": "Mild, rich Afghani-spiced mutton paired with smoky Arabian Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'Afgani Mutton' on Photo 2; confirm spelling.",
        "variants": [("Single", 369), ("Family Pack", 669), ("Jumbo", 959)],
    },
    {
        "category": "mandi",
        "name": "Fish Mandi",
        "description": "Whole-spiced roasted fish fillets over fragrant Arabian Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 339), ("Family Pack", 659), ("Jumbo", 899)],
    },
    {
        "category": "mandi",
        "name": "Prawns Mandi",
        "description": "Arabian-spiced prawns arranged over aromatic basmati Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 339), ("Family Pack", 669), ("Jumbo", 899)],
    },
    {
        "category": "mandi",
        "name": "Chicken Fried Mandi",
        "description": "Crisp golden fried chicken served on smoky Arabian Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 289), ("Family Pack", 539), ("Jumbo", 669)],
    },
    {
        "category": "mandi",
        "name": "Chicken Juicy Mandi",
        "description": "Tender, slow-cooked juicy chicken immersed in rich Mandi gravy and saffron rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 299), ("Family Pack", 559), ("Jumbo", 719)],
    },
    {
        "category": "mandi",
        "name": "Chicken Rosted Mandi",
        "description": "Herb and spice roasted chicken atop aromatic Arabian Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'Chicken Rosted' on Photo 2; confirm spelling ('Chicken Roasted Mandi').",
        "variants": [("Single", 299), ("Family Pack", 569), ("Jumbo", 749)],
    },
    {
        "category": "mandi",
        "name": "Al-Fam Chicken Mandi",
        "description": "Charcoal-grilled Yemeni Al-Faham chicken served with fragrant Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 299), ("Family Pack", 579), ("Jumbo", 729)],
    },
    {
        "category": "mandi",
        "name": "Chicken Madfoon Mandi",
        "description": "Slow-steamed foil-wrapped chicken madfoon over spiced Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 289), ("Family Pack", 569), ("Jumbo", 739)],
    },
    {
        "category": "mandi",
        "name": "Barbeq Chicken Mandi",
        "description": "Smoky barbecue-glazed chicken served on classic Arabian Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 329), ("Family Pack", 609), ("Jumbo", 739)],
    },
    {
        "category": "mandi",
        "name": "Paneer Mandi",
        "description": "Vegetarian grilled cottage cheese cubes over smoky saffron Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": True,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Single", 249), ("Family Pack", 499), ("Jumbo", 669)],
    },
    {
        "category": "mandi",
        "name": "Mashrrom Mandi",
        "description": "Vegetarian spiced roasted mushrooms over aromatic Arabian Mandi rice.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": True,
        "source_photo": "photo_2",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'Mashrrom Mandi' on Photo 2; confirm spelling ('Mushroom Mandi').",
        "variants": [("Single", 299), ("Family Pack", 539), ("Jumbo", 649)],
    },

    # ==================== NON-VEG STARTERS (Photo 1) ====================
    {
        "category": "non-veg-starters",
        "name": "Chicken 65",
        "description": "Crisp, spicy curry-leaf tossed Chicken 65 starter.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 289)],
    },
    {
        "category": "non-veg-starters",
        "name": "Chilli Chicken",
        "description": "Wok-tossed chicken bites with bell peppers, green chillies, and aromatic sauces.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 299)],
    },
    {
        "category": "non-veg-starters",
        "name": "Pepper Chicken",
        "description": "Crushed black pepper roasted chicken starter.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 299)],
    },
    {
        "category": "non-veg-starters",
        "name": "Dragon Chicken",
        "description": "Crisp chicken strips tossed in roasted cashew and smoky red chilli glaze.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": True,
        "verification_note": "Photo 1 shows slight motion blur on 309.00; confirm price (309 vs 369) in admin.",
        "variants": [("Standard", 309)],
    },
    {
        "category": "non-veg-starters",
        "name": "Chicken Magistic",
        "description": "Hyderabadi-style spiced yoghurt and curry-leaf chicken strips.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'Chicken Magistic' on Photo 1; confirm spelling ('Chicken Majestic').",
        "variants": [("Standard", 319)],
    },
    {
        "category": "non-veg-starters",
        "name": "Tandoori Chicken Tikka",
        "description": "Charcoal-roasted boneless chicken tikka marinated in spiced yoghurt.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 299)],
    },
    {
        "category": "non-veg-starters",
        "name": "Tandoori Chicken",
        "description": "Classic clay-oven roasted spiced chicken available in Half and Full portions.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_1",
        "needs_admin_verification": True,
        "verification_note": "Photo 1 lists 'Tandoori Chicken Half' (299.00) and 'Tandoori Chicken Full' (599.00) with glare on decimal digits; confirm prices.",
        "variants": [("Half", 299), ("Full", 599)],
    },
    {
        "category": "non-veg-starters",
        "name": "Murgan Malae Tikka",
        "description": "Velvety cream and mild cardamom marinated chicken tikka.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'Murgan Malae Tikka' on Photo 1; confirm spelling ('Murgh Malai Tikka').",
        "variants": [("Standard", 299)],
    },
    {
        "category": "non-veg-starters",
        "name": "Bbq Chicken",
        "description": "Flame-grilled smoky barbecue chicken starter.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 289)],
    },
    {
        "category": "non-veg-starters",
        "name": "Tangdi Kabab",
        "description": "Char-grilled spiced chicken drumsticks.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": True,
        "verification_note": "Photo 1 has glare on 369.00; confirm price in admin.",
        "variants": [("Standard", 369)],
    },
    {
        "category": "non-veg-starters",
        "name": "Spl Cashew Chicken",
        "description": "House special stir-fried chicken tossed with roasted cashews and aromatics.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "is_special": True,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 319)],
    },
    {
        "category": "non-veg-starters",
        "name": "Mutton Ghee Rost",
        "description": "Slow-roasted tender mutton finished in pure ghee and aromatic spices.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'Mutton Ghee Rost' on Photo 1; confirm spelling.",
        "variants": [("Standard", 379)],
    },
    {
        "category": "non-veg-starters",
        "name": "Mutton 65",
        "description": "Crisp fried spiced boneless mutton starter.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 379)],
    },
    {
        "category": "non-veg-starters",
        "name": "Chilli Mutton",
        "description": "Wok-tossed spicy chilli mutton starter with peppers.",
        "image_url": "/static/images/category-starters.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 369)],
    },

    # ==================== FISH AND SEAFOOD (Photo 1 bottom section) ====================
    {
        "category": "fish-and-seafood",
        "name": "Apoolo Fish",
        "description": "Crispy battered fish fillets tossed in garlic, curry leaves, and tangy spice.",
        "image_url": "/static/images/category-seafood.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_1",
        "needs_admin_verification": True,
        "verification_note": "Printed as 'Apoolo Fish' on Photo 1; confirm spelling ('Apollo Fish').",
        "variants": [("Standard", 339)],
    },
    {
        "category": "fish-and-seafood",
        "name": "Arabian Fish",
        "description": "Signature Arabian-spiced golden fried fish fillets.",
        "image_url": "/static/images/category-seafood.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 319)],
    },
    {
        "category": "fish-and-seafood",
        "name": "Chilli Fish",
        "description": "Savory tossed fish fillets with green chillies and capsicum.",
        "image_url": "/static/images/category-seafood.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 319)],
    },
    {
        "category": "fish-and-seafood",
        "name": "Pepper Chicken (Seafood Section Entry)",
        "description": "Printed as 'Pepper Chicken' inside the Fish & Seafood block on Menu Photo 1 at 329.00.",
        "image_url": "/static/images/category-seafood.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": True,
        "verification_note": "Photo 1 prints 'Pepper Chicken' (329.00) between Chilli Fish and Fish 65—likely intended as 'Pepper Fish'. Kept exact printed text for admin verification.",
        "variants": [("Standard", 329)],
    },
    {
        "category": "fish-and-seafood",
        "name": "Fish 65",
        "description": "Crisp spiced Fish 65 bites finished with fried curry leaves.",
        "image_url": "/static/images/category-seafood.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 329)],
    },
    {
        "category": "fish-and-seafood",
        "name": "Loose Prawns",
        "description": "Crisp fried spiced prawns tossed with garlic and crushed chilli.",
        "image_url": "/static/images/category-seafood.png",
        "is_veg": False,
        "is_popular": True,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 339)],
    },
    {
        "category": "fish-and-seafood",
        "name": "Pepper Prawns",
        "description": "Aromatic cracked black pepper roasted prawns.",
        "image_url": "/static/images/category-seafood.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 329)],
    },
    {
        "category": "fish-and-seafood",
        "name": "Prawns 65",
        "description": "Classic crispy spiced Prawns 65 starter.",
        "image_url": "/static/images/category-seafood.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 339)],
    },
    {
        "category": "fish-and-seafood",
        "name": "Prawn Chilli",
        "description": "Wok-seared chilli prawns with bell peppers and aromatics.",
        "image_url": "/static/images/category-seafood.png",
        "is_veg": False,
        "source_photo": "photo_1",
        "needs_admin_verification": False,
        "variants": [("Standard", 339)],
    },

    # ==================== SPECIAL DISHES (Photo 2 & Photo 3) ====================
    {
        "category": "special-dishes",
        "name": "Habibi Spl Mandi",
        "description": "Grand celebratory Habibi Special Mandi platter served in Jumbo Feast portion.",
        "image_url": "/static/images/hero-mandi.png",
        "is_veg": False,
        "is_popular": True,
        "is_special": True,
        "source_photo": "photo_2",
        "needs_admin_verification": False,
        "variants": [("Jumbo", 1499)],
    },
    {
        "category": "special-dishes",
        "name": "Chef Spl Biryani",
        "description": "Chef's signature celebratory biryani feast in Family Pack size.",
        "image_url": "/static/images/category-biryani.png",
        "is_veg": False,
        "is_popular": True,
        "is_special": True,
        "source_photo": "photo_3",
        "needs_admin_verification": False,
        "variants": [("Family Pack", 1599)],
    },
]


DEFAULT_SETTINGS = {
    "restaurant_name": "HABIBI ARABIAN MANDI",
    "tagline": "Authentic Arabian Mandi & Multi-Cuisine Dining",
    "logo_url": "",
    "hero_title": "Experience the Authentic Taste of Arabian Mandi",
    "hero_subtitle": (
        "Slow-cooked over gentle embers, layered with saffron-kissed basmati rice, roasted nuts, "
        "and warm Arabian hospitality. Crafted for families, gatherings, and memorable feasts."
    ),
    "about_title": "Hospitality Rooted in Arabian Tradition",
    "about_story": (
        "At Habibi Arabian Mandi, every platter begins with patient preparation—fragrant long-grain "
        "basmati rice infused with whole Arabian spices, paired with tender slow-cooked meats, "
        "char-grilled starters, and fresh seafood prepared to order."
    ),
    "about_atmosphere": (
        "Designed for shared dining and warm conversation, our dining hall blends deep charcoal "
        "tones, warm amber lantern light, and comfortable seating for both intimate dinners and large family feasts."
    ),
    "about_quality": (
        "We source fresh daily ingredients, roast whole spices in-house, and prepare each Mandi, "
        "Biryani, and grill dish in hygienic kitchens with strict temperature and freshness standards."
    ),
    "address": "Configurable in Admin Dashboard -> Restaurant Settings",
    "phone": "Configurable in Admin Dashboard -> Restaurant Settings",
    "whatsapp": "Configurable in Admin Dashboard -> Restaurant Settings",
    "email": "Configurable in Admin Dashboard -> Restaurant Settings",
    "maps_embed_url": "",
    "opening_hours": [
        {"day": "Monday - Thursday", "hours": "12:00 PM - 11:00 PM"},
        {"day": "Friday - Sunday", "hours": "12:00 PM - 11:30 PM"},
    ],
    "social_links": {
        "instagram": "",
        "facebook": "",
        "youtube": "",
    },
}


def seed_database(silent=False):
    # 1. Settings
    settings = RestaurantSettings.query.get(1)
    if not settings:
        settings = RestaurantSettings(
            id=1,
            restaurant_name=DEFAULT_SETTINGS["restaurant_name"],
            tagline=DEFAULT_SETTINGS["tagline"],
            logo_url=DEFAULT_SETTINGS["logo_url"],
            hero_title=DEFAULT_SETTINGS["hero_title"],
            hero_subtitle=DEFAULT_SETTINGS["hero_subtitle"],
            about_title=DEFAULT_SETTINGS["about_title"],
            about_story=DEFAULT_SETTINGS["about_story"],
            about_atmosphere=DEFAULT_SETTINGS["about_atmosphere"],
            about_quality=DEFAULT_SETTINGS["about_quality"],
            address=DEFAULT_SETTINGS["address"],
            phone=DEFAULT_SETTINGS["phone"],
            whatsapp=DEFAULT_SETTINGS["whatsapp"],
            email=DEFAULT_SETTINGS["email"],
            maps_embed_url=DEFAULT_SETTINGS["maps_embed_url"],
            opening_hours_json=json.dumps(DEFAULT_SETTINGS["opening_hours"]),
            social_links_json=json.dumps(DEFAULT_SETTINGS["social_links"]),
            enable_delivery=True,
            enable_cod=True,
            delivery_fee=Decimal("40"),
            free_delivery_above=Decimal("799"),
            available_tables_json=json.dumps(["T1", "T2", "T3", "T4", "T5", "T6"]),
            pickup_prep_minutes=20,
        )
        db.session.add(settings)
    else:
        settings.enable_delivery = True
        settings.enable_cod = True
        settings.delivery_fee = Decimal("40")
        settings.free_delivery_above = Decimal("799")

    # 2. Categories
    cat_map = {}
    for cdata in CATEGORIES_DATA:
        cat = Category.query.filter_by(slug=cdata["slug"]).first()
        if not cat:
            cat = Category(**cdata)
            db.session.add(cat)
            db.session.flush()
        cat_map[cdata["slug"]] = cat

    # 3. Food Items & Variants
    for idx, item_data in enumerate(MENU_ITEMS):
        slug = slugify(item_data["name"])
        existing = FoodItem.query.filter_by(slug=slug).first()
        if existing:
            continue
        cat = cat_map[item_data["category"]]
        food = FoodItem(
            category_id=cat.id,
            name=item_data["name"],
            slug=slug,
            description=item_data["description"],
            image_url=item_data["image_url"],
            is_veg=item_data.get("is_veg", False),
            is_available=True,
            is_popular=item_data.get("is_popular", False),
            is_special=item_data.get("is_special", False),
            source_photo=item_data.get("source_photo", "admin"),
            needs_admin_verification=item_data.get("needs_admin_verification", False),
            verification_note=item_data.get("verification_note", ""),
            prep_time_mins=25 if item_data["category"] in {"mandi", "biryani", "special-dishes"} else 15,
            display_order=idx + 1,
        )
        db.session.add(food)
        db.session.flush()
        for v_idx, (label, price) in enumerate(item_data["variants"]):
            db.session.add(
                FoodVariant(
                    food_item_id=food.id,
                    size_label=label,
                    price=Decimal(str(price)),
                    is_available=True,
                    display_order=v_idx,
                )
            )

    # 4. Initial Reviews (placeholder testimonials clearly about the dining experience)
    if Review.query.count() == 0:
        sample_reviews = [
            Review(
                customer_name="Amaan K.",
                rating=5,
                dish_name="Mutton Juicy Mandi",
                comment="The saffron rice aroma and fall-off-the-bone juicy mutton are extraordinary. Family packs are generous and perfect for gatherings.",
                is_approved=True,
            ),
            Review(
                customer_name="Farhana S.",
                rating=5,
                dish_name="Al-Fam Chicken Mandi",
                comment="Char-grilled Al-Fam chicken with smoky Mandi rice hits every note. Warm ambiance and prompt table service.",
                is_approved=True,
            ),
            Review(
                customer_name="Riyaz M.",
                rating=5,
                dish_name="Mutton Ghee Roast Biryani",
                comment="Rich, aromatic, and balanced spices. Also loved the Loose Prawns and Mutton Bone Soup to start.",
                is_approved=True,
            ),
        ]
        db.session.add_all(sample_reviews)

    # 5. Admin account (only if none exists; uses env var or prints a generated one-time password to CLI)
    generated_pw = None
    if Admin.query.count() == 0:
        admin_email = os.environ.get("INITIAL_ADMIN_EMAIL", "admin@habibimandi.local").strip().lower()
        admin_username = os.environ.get("INITIAL_ADMIN_USERNAME", "habibi_admin").strip()
        admin_pw = os.environ.get("INITIAL_ADMIN_PASSWORD", "").strip()
        if not admin_pw:
            generated_pw = secrets.token_urlsafe(12)
            admin_pw = generated_pw
        admin = Admin(
            username=admin_username,
            email=admin_email,
            full_name="Habibi Head Administrator",
            role="super_admin",
            password_hash=hash_password(admin_pw),
            is_active=True,
        )
        db.session.add(admin)

    db.session.commit()
    if not silent:
        print("Database initialized and menu seeded successfully.")
        print(f"Categories: {Category.query.count()} | Dishes: {FoodItem.query.count()} | Variants: {FoodVariant.query.count()}")
        if generated_pw:
            print("Initial Admin Created (set INITIAL_ADMIN_PASSWORD in .env to customize):")
            print(f"  Username: {admin_username}")
            print(f"  Email:    {admin_email}")
            print(f"  One-time Password: {generated_pw}")


if __name__ == "__main__":
    app = create_app()
    with app.app_context():
        db.create_all()
        seed_database(silent=False)
