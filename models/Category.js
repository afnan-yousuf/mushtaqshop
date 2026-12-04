import mongoose from "mongoose";


const CategorySchema = new mongoose.Schema({
    id:{
        type: String,
        required: [true,"Category ID is required"],
        unique: true,
        trim: true
    },
    name:{
        type: String,
        required: [true,"Category Name is required"],
        trim: true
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

export default mongoose.models.Category || mongoose.model("Category", CategorySchema)