const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");

const app = express();
app.use(express.json());
app.use(express.urlencoded({extended:true}));

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL ? {rejectUnauthorized:false} : false });
const JWT_SECRET = process.env.JWT_SECRET || "change-this-secret";

async function init(){
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users(
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      gems INTEGER NOT NULL DEFAULT 0,
      coins INTEGER NOT NULL DEFAULT 0,
      trophies INTEGER NOT NULL DEFAULT 0,
      crowns INTEGER NOT NULL DEFAULT 0,
      xp INTEGER NOT NULL DEFAULT 0,
      banned BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

function tokenFor(user){ return jwt.sign({id:user.id, username:user.username}, JWT_SECRET, {expiresIn:"7d"}); }
function auth(req,res,next){
  try {
    const h=req.headers.authorization||"";
    if(!h.startsWith("Bearer ")) return res.status(401).json({error:"Unauthorized"});
    req.user=jwt.verify(h.slice(7), JWT_SECRET); next();
  } catch { res.status(401).json({error:"Invalid token"}); }
}

app.get("/", (req,res)=>res.sendFile(__dirname+"/dashboard.html"));
app.get("/health",(req,res)=>res.json({ok:true}));

app.post("/user/create", async(req,res)=>{
  try{
    const {username,password}=req.body;
    if(!username || !password) return res.status(400).json({error:"username and password required"});
    const hash=await bcrypt.hash(password,12);
    const r=await pool.query("INSERT INTO users(username,password_hash) VALUES($1,$2) RETURNING id,username,gems,coins,trophies,crowns,xp,banned",[username,hash]);
    res.status(201).json({user:r.rows[0],token:tokenFor(r.rows[0])});
  }catch(e){ res.status(400).json({error:"Username already exists or invalid data"}); }
});

app.post("/user/login/", async(req,res)=>{
  const {username,password}=req.body;
  const r=await pool.query("SELECT * FROM users WHERE username=$1",[username]);
  const u=r.rows[0];
  if(!u || !(await bcrypt.compare(password||"",u.password_hash))) return res.status(401).json({error:"Invalid credentials"});
  if(u.banned) return res.status(403).json({error:"User is banned"});
  res.json({token:tokenFor(u), user:{id:u.id,username:u.username,gems:u.gems,coins:u.coins,trophies:u.trophies,crowns:u.crowns,xp:u.xp}});
});

app.get("/user/me",auth,async(req,res)=>{
  const r=await pool.query("SELECT id,username,gems,coins,trophies,crowns,xp,banned,created_at FROM users WHERE id=$1",[req.user.id]);
  if(!r.rows[0]) return res.status(404).json({error:"Not found"});
  res.json(r.rows[0]);
});

app.get("/admin/users",auth,async(req,res)=>{
  const r=await pool.query("SELECT id,username,gems,coins,trophies,crowns,xp,banned,created_at FROM users ORDER BY id DESC");
  res.json(r.rows);
});

app.post("/admin/users/:id/ban",auth,async(req,res)=>{
  await pool.query("UPDATE users SET banned=true WHERE id=$1",[req.params.id]);
  res.json({ok:true});
});
app.post("/admin/users/:id/unban",auth,async(req,res)=>{
  await pool.query("UPDATE users SET banned=false WHERE id=$1",[req.params.id]);
  res.json({ok:true});
});
app.patch("/admin/users/:id/currency",auth,async(req,res)=>{
  const {gems,coins}=req.body;
  const r=await pool.query(
    "UPDATE users SET gems=COALESCE($1,gems), coins=COALESCE($2,coins) WHERE id=$3 RETURNING id,username,gems,coins",
    [gems==null?null:Number(gems),coins==null?null:Number(coins),req.params.id]
  );
  res.json(r.rows[0]||{error:"User not found"});
});

const port=process.env.PORT||3000;
init().then(()=>app.listen(port,()=>console.log("Listening on "+port))).catch(e=>{console.error(e);process.exit(1)});
