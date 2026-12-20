import User from "../models/user.js";
import bcrypt from "bcrypt";
import { env } from "../config/env.js";
import { signToken } from "../utils/token.js";
import axios from "axios";
import nodemailer from "nodemailer";
import Otp from "../models/otp.js";


const transporter = nodemailer.createTransport({
    service:"gmail",
    host:"smtp.gmail.com",
    port:587,
    secure:false,
    auth:{
        user:env.EMAIL_USER,
        pass:env.GMAIL_APP_PASSWORD
    }
})


//function for create users
export function createUser(req,res){

    const data = req.body;
    //hashing the user password before save in database
    const hashPassword = bcrypt.hashSync(data.password,10);
    

    //get the data of request that sent through login form and create newUser object
    const newUser = new User({
        email : data.email,
        password : hashPassword,
        firstName : data.firstName,
        lastName : data.lastName,
       
    })

    //save the newUser object in database and respond a message that mentioned user is successfully created
    newUser.save().then(
        ()=>{
            res.json(
                { message:"user created successfully"}
            )
        }
    )
}


//function for login user
export function loginUser(req,res){
    const email = req.body.email
    const password = req.body.password

    //find user through email
    User.find({email:email}).then(
        (users)=>{
            if(users[0]==null){     //if there is no email in database that equal to user entered email when login
                res.status(404).json(              //respond user not found
                    {message:"user not found!"}
                )
            }
            else{
                const user = users[0] //if email found, get the user

                if(user.isBlocked){
                    res.status(403).json({
                        message : "user is blocked..contact admin.."
                    });
                    return;
                }
                
                const isPasswordCorrect = bcrypt.compareSync(password,user.password) // check if entered password correct or not

                //if password correct,create token when user login
                if(isPasswordCorrect){
                    const token = signToken(user);

                    res.json(
                        {message:"login successful",
                         token:token,   
                         role:user.role           
                        }
                    )
                }
                //if password was wrong respond invalid password
                else{
                    res.status(401).json(
                        {message:"invalid password"}
                    )
                }
            }
        }
    )
}


export function getUser(req,res){
    res.json(req.user);
}


export async function GoogleLogin(req,res){
    try{
        const response = await axios.get("https://www.googleapis.com/oauth2/v3/userinfo",{
            headers : {
                Authorization : `Bearer ${req.body.token}`
            }
        })

       /*  console.log(response.data) */

        const user = await User.findOne({email:response.data.email})

        if(user==null){

            const newUser = new User({
                email:response.data.email,
                firstName:response.data.given_name,
                lastName:response.data.family_name,
                password:"123",
                image : response.data.picture
            })

            await newUser.save();

            const token = signToken(newUser);

            res.json({
                message:"login successful",
                token:token,
                role:newUser.role
            });

        }else{

            if(user.isBlocked){
                    res.status(403).json({
                        message : "user is blocked..contact admin.."
                    });
                    return;
                }

            const token = signToken(user);

            res.json({
                message:"login successful",
                token:token,
                role:user.role
            });
        }

    }catch (err) {
    res.status(500).json({
        message: "google login failed",
        error: err.message
    });
}
} 


export async function validateOtpAndUpdatePassword(req,res){
    try{
        const otp = req.body.otp.trim();
        const newPassword = req.body.newPassword;
        const email = req.body.email.trim();

        const otpRecord = await Otp.findOne({email:email,otp:otp});

        if (!otpRecord || otpRecord.expiresAt < Date.now()) {
            return res.status(400).json({
                message: "OTP expired or invalid"
            });
        }

        await Otp.deleteMany({email:email});

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await User.updateOne({email:email},
            {$set:{password:hashedPassword,isEmailVerified:true}}
        )
        res.json({
            message:"password update successfully"
        });
    }
    catch(err){
        res.status(500).json({
            message:"failed to update password",
            error:err.message
        });
    }
}



export async function sendOTP(req,res){

    try{

    const email = req.body.email.trim()

    const user = await User.findOne({
        email:email
    })

    if(user===null){
        res.status(404).json({
            message:"user not found"
        })
        return
    }

    await Otp.deleteMany({
        email:email
    });

    const otpCode = Math.floor(100000+Math.random()*900000).toString();

    const otpDoc = new Otp({
        email:email,
        otp:otpCode,
        expiresAt: Date.now() + 5 * 60 * 1000 // 5 minutes
    });

    await otpDoc.save();

    const message ={
        from: env.EMAIL_USER,
        to:email,
        subject:"your OTP code.",
        text: `Your OTP code is ${otpCode}. It will expire in 5 minutes.`,

    }

    transporter.sendMail(message,(err,info)=>{
        if(err){
            return res.status(500).json({
                message:"failed to send OTP",
                error:err.message
            })
        }
        else{
            return res.json({
                message:"OTP sent successfully"
            })
        }
    })
    }
    catch(err){
        res.status(500).json({
            message:"failed to send otp",
            error:err.message
        })
    }
}



export async function getAllUsers(req,res){
    try{
        const users = await User.find().select("-password")
        res.json(users)
    }
    catch(err){
        res.status(500).json({
            message : "error fetching users..",
            error : err.message
        })
    }
}





export async function toggleBlockUser(req, res) {
    try {
        const userId = req.params.id;
        const { isBlocked } = req.body;

        // ✅ prevent self-block
        if (req.user.id === userId) {
            return res.status(400).json({ message: "You cannot block yourself" });
        }

        // ✅ fetch user first
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        

        // ✅ prevent blocking another admin
        if (user.role === "admin") {
            return res.status(400).json({ message: "Cannot block another admin" });
        }

        // ✅ now update
        user.isBlocked = isBlocked;
        await user.save();

        res.json({
            message: isBlocked ? "User blocked" : "User unblocked",
            user
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error" });
    }
}