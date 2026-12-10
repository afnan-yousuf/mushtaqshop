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
    qty:{
        type: Number,
        default: 0
    },
    details:{
        type: String
    },
    images:{
        type: [String],
        required: [true, "Product image is required"],
    },
    imagePublicId: {
      type: String, // Useful if you want to delete the image from Cloudinary later
    },
    cid:{
        type:String,
        required: [true,"Product Category is required"]
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    },
    {
        timestamps: true,
        toJSON: { 
            virtuals: true,
            transform: function(doc, ret) {
                ret.qty = ret.qty ?? 0;
                return ret;
            }
        },
        toObject: { 
            virtuals: true,
            transform: function(doc, ret) {
                ret.qty = ret.qty ?? 0;
                return ret;
            }
        }
    }
)

// Next.js reloads this module during development, but Mongoose retains compiled
// models. Recompile so schema changes (such as qty) reach database writes.
if (process.env.NODE_ENV === "development" && mongoose.models.Product) {
    mongoose.deleteModel("Product");
}

export default mongoose.models.Product || mongoose.model("Product", ProductSchema)
