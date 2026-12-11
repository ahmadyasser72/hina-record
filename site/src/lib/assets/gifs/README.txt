GIFs retrieved from https://tenor.com.

for i in *.gif
  magick convert -quality 34 $i (basename -s .gif $i).webp
end
