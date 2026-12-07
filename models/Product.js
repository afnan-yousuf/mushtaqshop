import mongoose from "mongoose"


const ProductSchema = new mongoose.Schema({
    sku:{
        type: String,
        required: [true,"Product SKU is required"],
        unique: true,
        trim: true
    },
    name:{
        type: String,
        required: [true,"Product Name is required"],
        trim: true
    },
    price:{
        type: Number,
        required: [true,"Product Price is required"]
    },
    details:{
        type: String
    },
    images:{
        type: [String],
        default: []
    },
    cid:{
        type:String,
        required: [true,"Product Category is required"]
    },
    status: {
      type: String,
      enum: ["active", "inactive"], // Only allows these two values
      default: "active",
    },
    },
    {
        timestamps: true,
    }
)

export default mongoose.models.Product || mongoose.model("Product", ProductSchema)
