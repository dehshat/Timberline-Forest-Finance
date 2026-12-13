#!/usr/bin/env python3
"""Train the Lookout's intent model and export it for the app.

The model is a multinomial logistic regression over hashed TF-IDF features
(word unigrams and bigrams, plus character 3- and 4-grams inside words).
The featurizer here is mirrored exactly in web/js/ai/nlu.js. Weights are
stored as int8 with one scale per intent, so the whole model is a few
hundred kilobytes and runs on the phone with no network.

Usage:
    python3 tools/train_lookout.py            # train, evaluate, export
    python3 tools/train_lookout.py --check    # train and evaluate only

Outputs:
    web/js/ai/model-data.js         the model the app loads
    tests/fixtures/nlu-parity.json  sentences and expected scores for the JS parity test
"""

import argparse
import base64
import json
import math
import random
import re
import sys
import unicodedata
from collections import Counter
from datetime import date
from pathlib import Path

import numpy as np
from scipy.sparse import csr_matrix
from sklearn.linear_model import LogisticRegression

ROOT = Path(__file__).resolve().parent.parent
OUT_MODEL = ROOT / 'web' / 'js' / 'ai' / 'model-data.js'
OUT_PARITY = ROOT / 'tests' / 'fixtures' / 'nlu-parity.json'

D = 4096          # hash buckets
SEED = 1307

# ---------------------------------------------------------------- featurizer

def normalize(s):
    s = unicodedata.normalize('NFKD', s.lower())
    s = ''.join(c for c in s if not ('̀' <= c <= 'ͯ'))
    s = re.sub(r'[₹$€]', ' cur ', s)
    s = re.sub(r'[0-9]+(?:[.,][0-9]+)*', ' 0 ', s)
    s = re.sub(r'[^a-z0-9 ]+', ' ', s)
    s = re.sub(r' +', ' ', s).strip()
    return s


def fnv(s):
    h = 0x811C9DC5
    for ch in s:
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def feats(text):
    s = normalize(text)
    toks = s.split(' ') if s else []
    out = ['w:' + t for t in toks]
    out += ['b:' + toks[i] + ' ' + toks[i + 1] for i in range(len(toks) - 1)]
    for t in toks:
        w = ' ' + t + ' '
        for n in (3, 4):
            out += ['c:' + w[i:i + n] for i in range(len(w) - n + 1)]
    return Counter(fnv(f) % D for f in out)


# ---------------------------------------------------------------- vocabulary for templates

PERIOD = ['today', 'this week', 'this month', 'yesterday', 'last week', 'last month', 'in the last 30 days', 'so far',
          'overall', 'in total', 'since i started', 'this past week', 'the past 7 days', 'over the weekend', '']
PERIOD_H = ['aaj', 'kal', 'is hafte', 'pichle hafte', 'is mahine', 'pichle mahine', '']
CAT = ['food', 'groceries', 'eating out', 'transport', 'travel', 'cabs', 'uber', 'shopping', 'clothes', 'bills', 'rent',
       'fun', 'entertainment', 'movies', 'health', 'medicine', 'coffee', 'swiggy', 'zomato', 'amazon', 'petrol', 'gym',
       'subscriptions', 'netflix', 'snacks', 'drinks', 'chai', 'lunch', 'dinner', 'khana']
SPECIES = ['fox', 'red fox', 'eagle', 'golden eagle', 'owl', 'great horned owl', 'bear', 'black bear', 'stag', 'deer',
           'otter', 'river otter', 'beaver', 'heron', 'grey heron', 'goat', 'mountain goat', 'snow leopard', 'leopard',
           'red panda', 'panda', 'hare', 'rabbit', 'bunny', 'snowshoe hare']
SPECIES_H = ['bhalu', 'lomdi', 'ullu', 'hiran', 'bakri', 'khargosh', 'bagula', 'baaz', 'tendua', 'udbilav']
AMOUNT = ['240', '1200', '1.5k', '500', '₹300', 'rs 99', '2k', '50', '15000', '₹1,250', '80', '650', '3.5k', 'rs. 450',
          '$12', '€8', '199', '20', '1 lakh', '4500', '120', '35', '999']
ITEM = ['coffee', 'lunch', 'groceries', 'uber', 'movie tickets', 'rent', 'medicines', 'shoes', 'swiggy', 'zomato order',
        'chai', 'petrol', 'metro card', 'books', 'dinner with friends', 'netflix', 'phone recharge', 'electricity bill',
        'gym fees', 'haircut', 'snacks', 'pizza', 'cab', 'auto', 'bus ticket', 'blinkit', 'vegetables', 'milk',
        'a gift', 'headphones', 'tshirt', 'beer', 'concert', 'doctor', 'wifi bill', 'biryani', 'momos', 'breakfast']
WHEN = ['', 'today', 'yesterday', 'this morning', 'last night', 'just now', 'at lunch', 'tonight']
GOAL = ['goal', 'savings goal', 'reserve fund', 'emergency fund', 'trip fund', 'laptop fund', 'bike fund', 'goa trip']

T = {}

T['spend'] = [
    'how much did i spend {period}', 'how much have i spent {period}', 'what did i spend {period}', 'total spending {period}',
    'my spending {period}', 'how much on {cat} {period}', 'how much did i spend on {cat}', 'how much have i spent on {cat} {period}',
    '{cat} spending {period}', "what's my {cat} spend", 'spent on {cat} {period}', 'how much money went to {cat}',
    'expenses {period}', 'show my expenses {period}', 'total expenses', 'kitna kharcha hua {period_h}', '{period_h} kitna kharch kiya',
    '{cat} pe kitna kharcha hua', 'how much did {cat} cost me {period}', 'what was my spend {period}', 'spend {period}',
    'how much went out {period}', 'how much have i burned through {period}', 'what are my expenses for {cat}',
    'total {cat} {period}', 'how much i spent {period}', 'amount spent {period}', 'spending on {cat}', 'what did {cat} cost {period}',
    '{period} spending', 'tell me my spending {period}', 'how much do i spend on {cat}', 'whats my total spend',
    'how much money did i spend {period}', 'mera kharcha {period_h}', '{cat} ka kharcha kitna hai',
]
T['safe_today'] = [
    'how much can i spend today', 'how much is left for today', "what's my daily limit", "what is today's line", 'can i afford {item} today',
    'can i spend {amount} today', 'am i under budget today', 'how much do i have left today', 'safe to spend', "what's safe to spend today",
    'daily budget', 'aaj kitna kharch kar sakta hoon', 'aaj ka limit kya hai', 'is it ok to buy {item}', 'should i buy {item}',
    'remaining for today', 'can i still spend today', "what's my line today", 'today limit', 'how much room today',
    'how much more can i spend today', 'can i get {item}', 'do i have money for {item} today', 'whats left today',
    'am i over today', 'did i go over today', 'today budget left', 'aaj kitna bacha hai', 'can i buy {item} for {amount}',
    'is {amount} ok for today', 'how much can i still spend',
    'can i buy {item} {when}', 'can i order {item} tonight', 'should i get {item} today', 'can i afford {item}', 'is {item} ok today',
    'can i treat myself to {item}', 'is it fine to buy {item} {when}', 'kya main {item} le sakta hoon',
]
T['budget_left'] = [
    'how much budget is left', 'how much is left this month', 'remaining budget', "what's left in my budget",
    'how much can i spend for the rest of the month', 'money left this month', 'is mahine kitna bacha hai', 'budget remaining',
    'how much do i have left for the month', "what's my monthly budget", 'how much of my budget have i used', 'monthly budget left',
    'how much budget do i have', 'left in budget', 'what remains this month', 'how much money is left', 'balance for the month',
    'budget kitna bacha', 'how much is left until payday', 'month budget status', 'how much of the budget is gone',
]
T['on_track'] = [
    'am i on track', 'am i on track this month', 'how am i doing', 'how am i doing this month', 'will i stay under budget',
    'am i overspending', 'am i spending too much', 'is my spending ok', "how's my budget looking", 'am i within budget',
    'will i make it to the end of the month', 'sab theek hai kya budget', 'am i doing well', 'give me a report', 'status update',
    'how is my month going', 'am i on pace', 'am i ahead or behind', 'monthly check', 'quick summary', 'summary',
    'how are my finances', 'how bad is it', 'am i good this month', 'overview', 'month so far', 'how did i do this month',
    'kya main budget mein hoon',
]
T['top_category'] = [
    'where does my money go', 'where did my money go {period}', 'what do i spend the most on', 'biggest category {period}',
    'top category', 'which category is highest', 'spending breakdown', 'show breakdown {period}', 'category wise spending',
    'what eats my budget', 'paisa kahan ja raha hai', 'where am i spending most', 'what am i wasting money on',
    'which category costs the most', 'break down my spending', 'categories {period}', 'split by category',
    'where is my money going', 'what takes most of my money', 'main kharcha kahan hota hai', 'top spending categories',
]
T['biggest_expense'] = [
    'what was my biggest expense {period}', 'largest purchase {period}', 'biggest purchase', 'most expensive thing i bought {period}',
    'my biggest spend', 'highest expense', 'sabse bada kharcha', 'biggest transaction {period}', 'what was the largest entry',
    'what cost the most {period}', 'my most expensive buy', 'top expense {period}', 'biggest single expense',
    'largest amount i spent', 'sabse mehenga kya kharida', 'costliest purchase {period}', 'most expensive item',
    'what was my priciest buy', 'which expense was the highest {period}',
]
T['recent_entries'] = [
    'show recent entries', 'what did i log today', 'last transactions', 'show my last expenses', 'recent spending',
    'what have i logged', 'list my entries', 'show transactions {period}', 'my latest entries', 'show ledger', 'last 5 entries',
    'what did i add', 'show what i spent on {period}', 'recent activity', 'what did i buy {period}', 'list expenses {period}',
    'history', 'show my history', 'last entry', 'recent logs', 'kya kya kharida {period_h}',
]
T['compare_periods'] = [
    'am i spending more than last week', 'compare this week to last week', 'this week vs last week', 'is my spending going up',
    'did i spend less than last week', 'how does this week compare', 'this month vs last month', 'spending trend',
    'pichle hafte se zyada kharcha hua kya', 'am i improving', 'is it better than last week', 'compare months',
    'more or less than last month', 'week over week', 'am i spending less now', 'is my spending down',
    'trend over the last weeks', 'did i do better than last month',
]
T['daily_average'] = [
    "what's my average daily spend", 'average per day', 'how much do i spend per day', 'daily average {period}',
    'how much do i spend a day on average', 'avg spending', 'average spend', 'per day spending', 'roz ka average kharcha',
    'typical day spend', 'mean daily spending', 'how much a day',
]
T['savings_total'] = [
    'how much have i saved', 'how much did i save {period}', 'total savings', 'my savings', 'savings {period}',
    'how much money did i put away', 'kitna bachaya', 'how much is in my savings', 'deposits {period}', 'what have i saved {period}',
    'saved so far', 'how much savings do i have', 'my deposits', 'savings total', 'how much went into savings',
    'kitni bachat hui', 'did i save anything {period}',
]
T['goal_progress'] = [
    'how close am i to my goal', 'goal progress', 'how far is my goal', 'how much more do i need for my goal', "what's my goal status",
    'reserve fund status', 'how much is left to save', 'goal kitna bacha hai', "how's my {goal} going", 'progress on {goal}',
    'how much of my goal is done', '{goal} progress', 'where am i on my {goal}', 'percent of goal', 'how much more for {goal}',
    'am i close to the summit', 'what milestone am i at', 'how far up the summit trail',
]
T['goal_eta'] = [
    'when will i reach my goal', 'when will i hit my savings goal', 'how long until i reach {goal}', 'how many months to my goal',
    'eta for my goal', 'when will i finish saving', 'goal kab tak poora hoga', 'when do i reach the summit',
    'how long will it take to save for {goal}', 'at this rate when will i get there', 'when will my {goal} be full',
    'how many weeks to {goal}', 'when can i afford my {goal}',
]
T['save_tip'] = [
    'how can i save more', 'tips to save money', 'help me spend less', 'how do i cut my spending', 'any advice', 'how to save',
    'what should i cut', 'how can i reduce expenses', 'give me a tip', 'paise kaise bachaye', 'where can i save',
    'how do i stop overspending', 'suggest ways to save', 'what can i do better', 'any suggestions', 'how to save on {cat}',
    'how do i spend less on {cat}', 'help me budget', 'kharcha kaise kam karu', 'advice please', 'what am i doing wrong',
]
T['log_expense'] = [
    '{amount} {item}', '{item} {amount}', 'spent {amount} on {item}', 'paid {amount} for {item}', 'i spent {amount} on {item} {when}',
    'add {amount} {item}', 'log {amount} for {item}', 'bought {item} for {amount}', '{amount} on {item}', '{item} {amount} {when}',
    '{amount} rs {item}', '{item} pe {amount} kharch kiye', '{amount} ka {item}', '{item} cost {amount}', '{amount} spent',
    'had {item} for {amount}', 'just paid {amount} for {item}', '{item} for {amount}', 'got {item} {amount}',
    'log expense {amount} {item}', 'expense {amount} {item}', '{amount} {item} {when}', 'add expense {item} {amount}',
    '{item} {amount} diye', 'paid {item} {amount}', 'spent {amount} {when}',
    'rs {amount} debited from a/c xx1234 to vpa {item}@okicici', 'your a/c xx4521 is debited by inr {amount} upi ref 31245',
    'sent rs {amount} to {item} via upi', 'inr {amount} spent on your card at {item}', 'paid rs {amount} to {item} upi txn 4412',
]
T['log_saving'] = [
    'saved {amount}', 'i saved {amount} today', 'put {amount} in savings', '{amount} saved', '{amount} to {goal}',
    'add {amount} to savings', 'deposit {amount}', '{amount} into {goal}', 'moved {amount} to savings', '{amount} sip',
    'invested {amount}', '{amount} bachaye', 'log savings {amount}', 'saved {amount} for {goal}', 'put away {amount}',
    'transfer {amount} to {goal}', 'add {amount} to my {goal}', 'stashed {amount}', 'deposited {amount} in {goal}',
    '{amount} savings', 'saving {amount} {when}',
]
T['undo_last'] = [
    'undo', 'undo last entry', 'delete the last entry', 'remove that', 'delete last transaction', 'that was wrong delete it',
    'cancel last one', 'remove the last expense', 'galat entry hata do', 'delete that', 'undo that', 'remove last',
    'oops undo', 'scratch that', 'take that back', 'delete my last log', 'wrong entry',
]
T['streak'] = [
    "what's my streak", 'how many days in a row', 'streak', 'how long is my streak', 'how many days under budget',
    'days under the line', 'did i keep my streak', 'clean days', 'streak count', 'how many good days',
    'current streak', 'did i break my streak', 'kitne din se budget mein hoon',
]
T['forest_level'] = [
    'what level am i', 'what level is my forest', 'how many trees do i have', 'tree count', 'my level', "what's the next level",
    'how close is the next level', 'what unlocks next', 'what does the next level unlock', 'level kya hai', 'how big is my forest',
    'how many trees', 'next unlock', 'what do i get at the next level', 'forest level', 'what is level {n}',
    'kitne ped hain', 'how far to the next level',
]
T['grow_trees'] = [
    'how do i grow trees', 'how do i get more trees', 'how do trees grow', 'how to plant trees', 'how do i level up',
    'how can i grow the forest', "why didn't a tree grow", 'when do i get a tree', 'how do i earn trees', 'ped kaise ugate hain',
    'how does the forest grow', 'what makes trees grow', 'how do i get saplings', 'why no new trees', 'how to grow faster',
    'how do i unlock more', 'how does growth work', 'how many trees per day',
]
T['health'] = [
    'why is it hazy', "what's the haze", 'forest health', 'why is there smoke', 'why is my forest grey', 'how do i clear the haze',
    'what does health mean', 'health score', 'why is the forest sick', 'dhuan kyun hai', "what's the gauge", 'why is it foggy',
    'how is the forest doing', 'why is it so dark', 'what is the percentage at the top', 'how do i fix the haze',
    'forest condition', 'what lowers health',
]
T['species_status'] = [
    'where is the {species}', 'how do i get the {species}', 'why did the {species} leave', 'is the {species} here',
    'when will the {species} come back', 'how do i attract the {species}', '{species}', 'what does the {species} need',
    'tell me about the {species}', '{species} kahan hai', "where's my {species}", 'bring back the {species}', 'unlock the {species}',
    'what makes the {species} come', 'why is the {species} gone', 'how to see the {species}', 'did the {species} come back',
    '{species} kaise aayega', 'what about the {species}',
    '{species_h} kab aayega', '{species_h} kahan gaya', '{species_h} kaise milega', '{species_h} wapas kab aayega', '{species_h} kahan hai',
    '{species_h} kyun chala gaya', 'mera {species_h} kahan hai',
]
T['species_list'] = [
    'which animals are here', 'what animals live in the valley', 'list the animals', 'how many species do i have',
    'who lives in the forest', 'what wildlife is there', 'which animals have i seen', 'show me the animals', 'kaun se janwar hain',
    'any new animals', 'what animals are left to find', 'which animals are missing', 'how many animals', 'wildlife status',
    'which species are home', 'animals', 'what can i find in the valley',
]
T['encounter'] = [
    'where did the animal go', 'where is it hiding', 'help me find the animal', 'where are the tracks', "i can't find it",
    'where did it run', 'something ran across', 'what was that animal', 'follow the tracks', 'which bush', 'hint',
    'where did it hide', 'i saw something run', 'find the animal', 'where is the hiding spot', 'janwar kahan chhupa',
    'what just ran past', 'help me track it', 'which way did it go',
]
T['directives'] = [
    'what are my directives', 'what should i do today', 'any tasks', 'what are my goals for today', 'show directives',
    'what quests do i have', 'missions', 'challenges', 'aaj kya karna hai', 'what are the directives', 'my tasks',
    'what can i complete', 'field directives', 'which directive is closest', 'what to do next', 'any challenges today',
]
T['late_night'] = [
    'how many late night orders', 'late orders this week', 'did i order food late at night', 'night time spending',
    'midnight snacks', 'late night swiggy', 'raat ko kitna order kiya', 'how much did i spend at night', 'late night spending',
    'what counts as a late order', 'night orders', 'after 10pm orders',
]
T['impulse'] = [
    'impulse buys', 'did i make any impulse purchases', 'how many impulse buys this week', 'unplanned purchases',
    'what counts as an impulse buy', 'impulse shopping', 'did i splurge', 'big unplanned buys', 'shopping sprees',
    'did i buy anything on impulse', 'impulse spending',
]
T['greeting'] = [
    'hi', 'hello', 'hey', 'hey lookout', 'good morning', 'good evening', 'namaste', 'hello there', 'yo', 'hi there', 'morning',
    'hola', 'hey there', 'hello lookout', 'good afternoon', 'evening', 'hii', 'heyy', 'hi lookout', 'ranger come in',
    'come in lookout', 'radio check', 'anyone there',
]
T['how_are_you'] = [
    'how are you', "how's it going", 'how are things', 'kaise ho', "how's the valley", "what's up", 'sup',
    "how's the view up there", 'all good', 'how are you doing', 'how is it up there', 'how was your day', 'you ok',
]
T['thanks'] = [
    'thanks', 'thank you', 'thx', 'ty', 'great thanks', 'cool', 'ok thanks', 'shukriya', 'dhanyavaad', 'nice', 'got it',
    'awesome', 'perfect', 'ok', 'okay', 'great', 'thanks lookout', 'appreciate it', 'copy that', 'roger', 'noted', 'alright',
]
T['help'] = [
    'help', 'what can you do', 'how does this work', 'what can i ask', 'how do i use this', 'commands', 'what do you do',
    'guide me', "i'm confused", 'explain the app', 'kya kar sakte ho', 'what are you for', 'how do i log', 'how to use the radio',
    'what questions can i ask', 'teach me', 'instructions', 'how does the app work',
]
T['about_privacy'] = [
    'is my data safe', 'do you send my data anywhere', 'are you online', 'do you use the internet', 'is this private',
    'where is my data stored', 'do you sell my data', 'are you chatgpt', 'which ai is this', 'are you an ai', 'do you track me',
    'is it secure', 'who can see my data', 'does this need internet', 'is my info uploaded', 'are you a real person',
    'how does the ai work', 'is this on device', 'do you store my messages',
]
T['who_are_you'] = [
    'who are you', 'what are you', 'what is the lookout', 'your name', 'are you a ranger', 'who is this', 'tum kaun ho',
    "what's your name", 'who am i talking to', 'introduce yourself', 'what is ch-04', 'where are you',
]
T['settings_budget'] = [
    'change my budget', 'set my budget to {amount}', 'update budget', 'edit my goal', 'change goal amount', 'change currency',
    'switch to dollars', 'set goal to {amount}', 'change my savings goal', 'increase my budget', 'lower my budget',
    'budget badalna hai', 'set monthly budget', 'rename my goal', 'change the goal name', 'switch to euros', 'use rupees',
    'my budget is {amount}', 'open settings', 'settings',
]
T['reminder'] = [
    'remind me', 'set a reminder', 'remind me every evening', 'turn on notifications', 'can you remind me to log',
    'daily reminder', 'notification settings', 'stop reminders', 'turn off notifications', 'remind me at 9',
    'evening check in', 'yaad dilana', 'nudge me to log',
]
T['share'] = [
    'share my forest', 'share my valley', 'make a postcard', 'show my friends', 'share', 'post my forest', 'export image',
    'screenshot of my forest', 'send my forest to a friend', 'share a picture', 'postcard', 'i want to share my progress',
]
T['out_of_scope'] = [
    'tell me a joke', "what's the weather today", 'who won the match', 'write me a poem', 'what is the capital of france',
    'play some music', "what's 2+2", 'translate this', 'recipe for pasta', 'best stocks to buy', 'should i invest in crypto',
    'book a cab', 'order pizza for me', 'call mom', 'set an alarm', 'what time is it', 'news today', 'who is the president',
    'sing a song', "i'm bored", 'do you love me', 'write code in python', 'how to lose weight', 'movie recommendations',
    "what's the bitcoin price", 'how old are you', 'tell me a story', 'open youtube', 'send money to rahul', 'pay my bill',
    'check my bank balance', 'how to make money fast', 'should i take a loan', "what's my credit score", 'tax advice',
    'what is inflation', 'explain quantum physics', "what's the meaning of life", 'football score', 'cricket score',
    'where is the nearest atm', 'convert 100 usd to inr', 'who made you', 'are you sentient', 'what should i eat',
    'is it going to rain', 'find me a job', 'how do i cook rice', 'what is love', 'best phone to buy', 'mutual funds or fd',
    'how to invest 10000', 'give me stock tips', 'play a game', 'what day is it', 'help me with homework', 'whats the news',
    'book a flight to goa', 'recommend a book', 'how tall is everest', 'shayari sunao', 'gaana bajao', 'mausam kaisa hai',
    'blue', 'asdf', 'lol', 'hmm', 'banana', 'what', 'test', 'random text here', 'can you hear me dancing',
    'make me laugh', 'who is the ceo of google', 'what is the population of india', 'say something cool', 'who is elon musk',
    'what is the time in london', 'how far is the moon', 'what is python', 'tell me a fun fact', 'who is the best actor',
    'should i buy bitcoin', 'should i buy crypto', 'is crypto a good investment', 'should i invest in stocks', 'which mutual fund should i buy',
    'should i buy gold', 'should i buy tesla stock', 'is ethereum a good buy', 'should i sell my shares', 'buy or sell nifty',
    'gold price today', 'is it a good time to buy a house', 'which stock will go up', 'should i buy shares of reliance', 'best sip to start',
    'is real estate a good investment', 'should i put money in crypto', 'dogecoin', 'sensex today', 'share market tips',
]

# Hand-written check set: phrasings that do not come from the templates above.
EVAL = [
    ('how much did i blow on food this week', 'spend'), ('money spent yesterday?', 'spend'), ('total for groceries this month', 'spend'),
    ('spending today', 'spend'), ('how much have i spent on cabs lately', 'spend'), ('what did transport cost me last month', 'spend'),
    ('can i buy a pizza tonight', 'safe_today'), ('room left today?', 'safe_today'), ('how much can i spend now', 'safe_today'),
    ('what is my limit for today', 'safe_today'), ('is 500 too much today', 'safe_today'),
    ('budget left?', 'budget_left'), ('how much is remaining in december', 'budget_left'), ('whats left for this month', 'budget_left'),
    ('am i doing ok this month', 'on_track'), ('will i go over budget', 'on_track'), ('how am i tracking', 'on_track'),
    ('where is all my money going', 'top_category'), ('which category did i spend most on', 'top_category'),
    ('biggest expense this month', 'biggest_expense'), ('what was the priciest thing this week', 'biggest_expense'),
    ('show me what i logged', 'recent_entries'), ('last few transactions', 'recent_entries'),
    ('did i spend more this week than last', 'compare_periods'), ('compared to last month how am i', 'compare_periods'),
    ('what do i spend daily on average', 'daily_average'),
    ('how much did i save this month', 'savings_total'), ('total saved', 'savings_total'),
    ('how close is my emergency fund', 'goal_progress'), ('goal status', 'goal_progress'),
    ('when will i be done saving', 'goal_eta'), ('how long till the goal', 'goal_eta'),
    ('any tips to cut costs', 'save_tip'), ('how can i spend less on food', 'save_tip'),
    ('230 auto', 'log_expense'), ('spent 99 on chai', 'log_expense'), ('paid 1200 rent share', 'log_expense'), ('coffee 180', 'log_expense'),
    ('450 for uber yesterday', 'log_expense'), ('2k on shoes', 'log_expense'),
    ('saved 2000', 'log_saving'), ('put 500 into the emergency fund', 'log_saving'), ('1000 sip done', 'log_saving'),
    ('undo the last one', 'undo_last'), ('delete that entry', 'undo_last'),
    ('how many days have i been under budget', 'streak'), ('my streak?', 'streak'),
    ('what level is the valley', 'forest_level'), ('number of trees', 'forest_level'),
    ('how do i plant more trees', 'grow_trees'), ('why no tree today', 'grow_trees'),
    ('why is the valley smoky', 'health'), ('what is forest health', 'health'),
    ('where did the fox go', 'species_status'), ('how do i get the snow leopard', 'species_status'), ('is the owl back', 'species_status'),
    ('what animals do i have', 'species_list'), ('which animals are missing', 'species_list'),
    ('where did that animal hide', 'encounter'), ('i cant find the tracks', 'encounter'),
    ('what are today\'s directives', 'directives'), ('any missions for me', 'directives'),
    ('late night food orders', 'late_night'), ('did i buy stuff on impulse', 'impulse'),
    ('hey', 'greeting'), ('good morning lookout', 'greeting'), ('how are you doing up there', 'how_are_you'),
    ('thanks a lot', 'thanks'), ('what can i ask you', 'help'), ('is my data private', 'about_privacy'),
    ('who am i chatting with', 'who_are_you'), ('change the budget please', 'settings_budget'),
    ('can you remind me tonight', 'reminder'), ('share a postcard', 'share'),
    ('what is the weather like', 'out_of_scope'), ('tell me something funny', 'out_of_scope'), ('who is the prime minister', 'out_of_scope'),
    ('write an essay', 'out_of_scope'), ('what stocks should i buy', 'out_of_scope'),
    ('should i buy bitcoin', 'out_of_scope'), ('is gold a good buy now', 'out_of_scope'), ('bhalu kab aayega', 'species_status'),
    ('lomdi kahan gayi', 'species_status'), ('rs 450 debited to vpa zomato@paytm', 'log_expense'),
]

# ---------------------------------------------------------------- generation

KEYS = 'qwertyuiopasdfghjklzxcvbnm'
NEAR = {c: KEYS[max(0, i - 1):i + 2].replace(c, '') for i, c in enumerate(KEYS)}


def typo(text, R):
    words = text.split(' ')
    idx = [i for i, w in enumerate(words) if len(w) >= 4 and w.isalpha()]
    if not idx:
        return text
    i = R.choice(idx)
    w = list(words[i])
    k = R.randrange(len(w))
    op = R.random()
    if op < 0.3:
        del w[k]
    elif op < 0.55 and k < len(w) - 1:
        w[k], w[k + 1] = w[k + 1], w[k]
    elif op < 0.75:
        w.insert(k, w[k])
    else:
        w[k] = R.choice(NEAR.get(w[k], 'e') or 'e')
    words[i] = ''.join(w)
    return ' '.join(words)


PREFIX = ['', '', '', '', 'hey ', 'lookout ', 'ok ', 'pls ', 'can you tell me ', 'quick question ', 'so ', 'um ', 'tell me ', 'bhai ']
SUFFIX = ['', '', '', '?', '?', '.', ' please', ' pls', ' lookout', ' yaar']


def fill(tpl, R):
    out = tpl
    for key, pool in (('{period}', PERIOD), ('{period_h}', PERIOD_H), ('{cat}', CAT), ('{species_h}', SPECIES_H), ('{species}', SPECIES), ('{amount}', AMOUNT),
                      ('{item}', ITEM), ('{when}', WHEN), ('{goal}', GOAL), ('{n}', [str(n) for n in range(2, 13)])):
        while key in out:
            out = out.replace(key, R.choice(pool), 1)
    return re.sub(' +', ' ', out).strip()


def generate(per_intent=480, seed=SEED):
    R = random.Random(seed)
    rows = []
    for intent, tpls in T.items():
        seen = set()
        tries = 0
        n = per_intent if intent != 'out_of_scope' else per_intent + 200
        while len(seen) < n and tries < n * 30:
            tries += 1
            s = fill(R.choice(tpls), R)
            if intent not in ('thanks', 'greeting', 'out_of_scope') or R.random() < 0.5:
                s = R.choice(PREFIX) + s + R.choice(SUFFIX)
            if R.random() < 0.3:
                s = typo(s, R)
            if R.random() < 0.15:
                s = s.capitalize()
            seen.add(s.strip())
        rows += [(s, intent) for s in seen]
    R.shuffle(rows)
    return rows


# ---------------------------------------------------------------- training

def vectorize(texts, idf=None):
    data, ind, ptr = [], [], [0]
    counts = [feats(t) for t in texts]
    if idf is None:
        df = np.zeros(D)
        for c in counts:
            for j in c:
                df[j] += 1
        n = len(texts)
        idf = np.log((1 + n) / (1 + df)) + 1
    for c in counts:
        row = {j: (1 + math.log(v)) * idf[j] for j, v in c.items()}
        norm = math.sqrt(sum(x * x for x in row.values())) or 1.0
        for j, x in sorted(row.items()):
            ind.append(j)
            data.append(x / norm)
        ptr.append(len(ind))
    return csr_matrix((data, ind, ptr), shape=(len(texts), D)), idf


def quantize(clf, idf, labels):
    W = clf.coef_  # K x D
    scale = np.abs(W).max(axis=1) / 127.0
    scale[scale == 0] = 1.0
    Wq = np.clip(np.round(W / scale[:, None]), -127, 127).astype(np.int8)
    imin, imax = float(idf.min()), float(idf.max())
    idfq = np.clip(np.round((idf - imin) / (imax - imin) * 255), 0, 255).astype(np.uint8)
    return {'Wq': Wq, 'scale': scale.astype(np.float32), 'bias': clf.intercept_.astype(np.float32), 'idfq': idfq, 'imin': imin, 'imax': imax, 'labels': labels}


def predict_q(q, text):
    idf = q['imin'] + q['idfq'].astype(np.float64) * (q['imax'] - q['imin']) / 255.0
    c = feats(text)
    row = {j: (1 + math.log(v)) * idf[j] for j, v in c.items()}
    norm = math.sqrt(sum(x * x for x in row.values())) or 1.0
    z = q['bias'].astype(np.float64).copy()
    for j, x in row.items():
        z += (x / norm) * q['Wq'][:, j].astype(np.float64) * q['scale']
    z -= z.max()
    p = np.exp(z)
    p /= p.sum()
    return p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true', help='train and evaluate without writing files')
    ap.add_argument('--C', type=float, default=12.0)
    args = ap.parse_args()

    rows = generate()
    labels = sorted(T.keys())
    li = {l: i for i, l in enumerate(labels)}
    cut = int(len(rows) * 0.85)
    train, test = rows[:cut], rows[cut:]
    Xtr, idf = vectorize([r[0] for r in train])
    ytr = np.array([li[r[1]] for r in train])
    clf = LogisticRegression(alpha=1.0 / args.C, max_iter=3000)
    clf.fit(Xtr, ytr)
    q = quantize(clf, idf, labels)

    def acc(pairs):
        ok = 0
        miss = []
        for text, want in pairs:
            got = labels[int(np.argmax(predict_q(q, text)))]
            if got == want:
                ok += 1
            else:
                miss.append((text, want, got))
        return ok / len(pairs), miss

    test_acc, _ = acc(test)
    eval_acc, miss = acc(EVAL)
    print(f'examples: {len(rows)}  intents: {len(labels)}  buckets: {D}')
    print(f'held-out template accuracy (int8): {test_acc:.3f}')
    print(f'hand-written check accuracy (int8): {eval_acc:.3f}')
    for text, want, got in miss:
        print(f'  miss: {text!r}  want {want}  got {got}')
    if test_acc < 0.9:
        print('held-out accuracy under 0.90, not exporting', file=sys.stderr)
        sys.exit(1)
    if args.check:
        return

    b64 = lambda a: base64.b64encode(a.tobytes()).decode('ascii')
    model = {
        'version': 1, 'D': D, 'labels': labels,
        'idfMin': round(q['imin'], 6), 'idfMax': round(q['imax'], 6), 'idf': b64(q['idfq']),
        'W': b64(np.ascontiguousarray(q['Wq'].T)),  # D x K, bucket-major
        'scale': [float(f'{s:.8g}') for s in q['scale']], 'bias': [float(f'{b:.8g}') for b in q['bias']],
        'trained': date.today().isoformat(), 'examples': len(rows),
        'accuracy': {'heldOut': round(test_acc, 4), 'handWritten': round(eval_acc, 4)},
    }
    OUT_MODEL.parent.mkdir(parents=True, exist_ok=True)
    OUT_MODEL.write_text('// Generated by tools/train_lookout.py. Do not edit by hand.\n'
                         '// Intent model for the Lookout: hashed TF-IDF features, multinomial logistic regression, int8 weights.\n'
                         'export default ' + json.dumps(model, separators=(',', ':')) + ';\n')
    probe = [t for t, _ in EVAL[::3]] + ['240 coffee', 'Where did the fox go?', 'Kitna kharcha hua aaj', 'naïve café ₹1,250.50']
    parity = [{'text': t, 'norm': normalize(t), 'intent': labels[int(np.argmax(p))], 'p': round(float(p.max()), 6)}
              for t in probe for p in [predict_q(q, t)]]
    OUT_PARITY.parent.mkdir(parents=True, exist_ok=True)
    OUT_PARITY.write_text(json.dumps(parity, indent=1) + '\n')
    print(f'wrote {OUT_MODEL.relative_to(ROOT)} ({OUT_MODEL.stat().st_size // 1024} KB) and {OUT_PARITY.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
