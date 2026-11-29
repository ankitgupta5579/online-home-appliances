const getUserProfile = async (req, res) => {
    try {
        return res.status(200).json({
            message: "User profile fetched successfully",
            user: req.user
        });

    } catch (error) {
        console.error("Profile Error:", error);

        return res.status(500).json({
            message: "Server error while fetching profile"
        });
    }
};

module.exports = { getUserProfile };