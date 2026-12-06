import React from "react";
import { View } from "react-native";
import { Card } from "@/src/components/global/card";
import { Skeleton } from "@/src/components/global/skeleton";

export function ProjectSkeletonLoading() {
  return (
    <View className="pt-2">
      {[1, 2, 3, 4, 5, 6].map((item) => (
        <Card key={item} className="rounded-2xl mb-3 overflow-hidden border-border/40">
          <View className="flex-row items-center p-4">
            <Skeleton className="w-14 h-16 rounded-xl" />
            <View className="flex-1 ml-3">
              <View className="flex-row items-center gap-x-2 mb-2">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </View>
              <Skeleton className="h-4 w-44 rounded-lg mb-1.5" />
              <Skeleton className="h-3 w-36 rounded-lg mb-2" />
              <View className="flex-row items-center justify-between">
                <Skeleton className="h-3 w-24 rounded-md" />
                <Skeleton className="h-3 w-16 rounded-md" />
              </View>
            </View>
            <Skeleton className="w-4 h-4 rounded-full ml-2" />
          </View>
        </Card>
      ))}
    </View>
  );
}
